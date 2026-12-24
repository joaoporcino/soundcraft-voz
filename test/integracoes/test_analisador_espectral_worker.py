"""Worker de análise espectral e ligação de ponta a ponta com WAVs sintéticos."""

import importlib.util
import json
import math
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
import pytest

RAIZ = Path(__file__).parents[2]
WORKER_PATH = RAIZ / "src" / "integracoes" / "adapters" / "analisador-espectral-worker.py"
PONTE = RAIZ / "test" / "fixtures" / "analisar-wav.js"
SPEC = importlib.util.spec_from_file_location("analisador_espectral_worker", WORKER_PATH)
worker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(worker)

TAXA = 48_000


def gravar(caminho, *canais, taxa=TAXA, largura=2):
    dados = np.stack([np.clip(np.round(c * 32767), -32768, 32767) for c in canais], axis=1).astype("<i2")
    with wave.open(str(caminho), "wb") as wav:
        wav.setnchannels(len(canais))
        wav.setsampwidth(largura)
        wav.setframerate(taxa)
        wav.writeframes(dados.tobytes() if largura == 2 else b"\x80" * dados.size)
    return caminho


def tempo(duracao):
    return np.arange(round(duracao * TAXA)) / TAXA


def seno(hz, duracao, pico):
    return pico * np.sin(2 * np.pi * hz * tempo(duracao))


def ruido_rosa(duracao, semente=2026, rms=0.08, realce=None):
    """Ruído com potência 1/f entre 20 Hz e 20 kHz; realce = (Hz, dB, Q) de um filtro de pico."""
    n = round(duracao * TAXA)
    sorte = np.random.default_rng(semente)
    espectro = sorte.normal(size=n // 2 + 1) + 1j * sorte.normal(size=n // 2 + 1)
    hz = np.fft.rfftfreq(n, 1 / TAXA)
    util = (hz >= 20) & (hz <= 20_000)
    espectro[~util] = 0
    espectro[util] /= np.sqrt(hz[util])
    if realce:
        centro, ganho, q = realce
        a = 10 ** (ganho / 40)
        s = 1j * hz / centro
        espectro *= (s * s + s * a / q + 1) / (s * s + s / (a * q) + 1)
    sinal = np.fft.irfft(espectro, n)
    return sinal * rms / np.sqrt(np.mean(sinal**2))


def fundo(duracao, semente=5, rms=0.001):
    return np.random.default_rng(semente).normal(scale=rms, size=round(duracao * TAXA))


def pedido(arquivo, modo="espectro", duracao=2, canal=1, taxa=TAXA):
    return {"modo": modo, "arquivo": str(arquivo), "taxaHz": taxa, "canal": canal, "duracaoS": duracao}


def banda(medicao, hz):
    return min(medicao["bandas"], key=lambda b: abs(math.log2(b["frequenciaHz"] / hz)))


def test_nivel_de_tom_e_canal_escolhido(tmp_path):
    arquivo = gravar(tmp_path / "dois.wav", seno(250, 2, 0.1), seno(1000, 2, 0.5))
    medicao = worker.medir(pedido(arquivo, canal=2))["medicao"]
    assert medicao["resolucaoPorOitava"] == 6
    assert medicao["duracaoAtivaS"] == pytest.approx(2, abs=0.2)
    assert banda(medicao, 1000)["nivelDb"] == pytest.approx(20 * math.log10(0.5 / math.sqrt(2)), abs=0.1)
    assert banda(medicao, 250)["nivelDb"] is None or banda(medicao, 250)["nivelDb"] < -80


def test_ruido_rosa_mede_plano_entre_bandas(tmp_path):
    arquivo = gravar(tmp_path / "rosa.wav", ruido_rosa(10))
    medicao = worker.medir(pedido(arquivo, duracao=10))["medicao"]
    niveis = [b["nivelDb"] for b in medicao["bandas"] if 100 <= b["frequenciaHz"] <= 12_000]
    assert max(niveis) - min(niveis) < 4


def test_quadros_tem_grade_e_instantes_do_contrato(tmp_path):
    arquivo = gravar(tmp_path / "tom.wav", seno(2000, 2, 0.2))
    saida = worker.medir(pedido(arquivo, "quadros"))
    assert saida["estado"] == "medido"
    assert saida["resolucaoPorOitava"] == 12
    assert len(saida["frequenciasHz"]) == 97
    instantes = [q["instanteS"] for q in saida["quadros"]]
    assert instantes[0] == pytest.approx(16_384 / TAXA)
    assert np.diff(instantes) == pytest.approx(0.1)
    for quadro in saida["quadros"]:
        maior = int(np.argmax(quadro["niveisDb"]))
        assert saida["frequenciasHz"][maior] == pytest.approx(2000)
        assert quadro["niveisDb"][maior] == pytest.approx(20 * math.log10(0.2 / math.sqrt(2)), abs=0.2)


@pytest.mark.parametrize("modo", ["espectro", "quadros"])
def test_curto_e_silencioso_nao_viram_medicao(tmp_path, modo):
    curto = gravar(tmp_path / "curto.wav", seno(1000, 1.6, 0.2))
    assert worker.medir(pedido(curto, modo, duracao=2)) == {"estado": "curto"}
    mudo = gravar(tmp_path / "mudo.wav", np.zeros(2 * TAXA))
    assert worker.medir(pedido(mudo, modo)) == {"estado": "silencioso"}
    baixo = gravar(tmp_path / "baixo.wav", seno(1000, 2, 0.0005))
    assert worker.medir(pedido(baixo, modo)) == {"estado": "silencioso"}


def test_wav_invalido_tem_motivo_proprio(tmp_path):
    texto = tmp_path / "texto.wav"
    texto.write_bytes(b"isto nao e um wav")
    vazio = tmp_path / "vazio.wav"
    vazio.write_bytes(b"")
    oito_bits = gravar(tmp_path / "oito.wav", seno(1000, 2, 0.2), largura=1)
    outra_taxa = gravar(tmp_path / "taxa.wav", seno(1000, 2, 0.2), taxa=16_000)
    truncado = gravar(tmp_path / "truncado.wav", seno(1000, 2, 0.2))
    truncado.write_bytes(truncado.read_bytes()[:-1000])
    mono = gravar(tmp_path / "mono.wav", seno(1000, 2, 0.2))
    esperado = {"estado": "falha", "motivo": "wav_invalido"}
    for arquivo in (texto, vazio, oito_bits, outra_taxa, truncado):
        assert worker.medir(pedido(arquivo)) == esperado, arquivo.name
    assert worker.medir(pedido(mono, canal=2)) == esperado


def test_arquivo_inacessivel_e_pedido_malformado(tmp_path):
    inacessivel = {"estado": "falha", "motivo": "arquivo_inacessivel"}
    assert worker.medir(pedido(tmp_path / "nao-existe.wav")) == inacessivel
    assert worker.medir(pedido(tmp_path)) == inacessivel
    recusado = {"estado": "falha", "motivo": "falha_execucao"}
    for invalido in (None, {}, pedido("relativo.wav"), pedido("//servidor/pasta/a.wav"),
                     pedido(tmp_path / "a.wav", canal=0), pedido(tmp_path / "a.wav", duracao=121),
                     pedido(tmp_path / "a.wav", taxa=16_000), pedido(tmp_path / "a.wav", "outro")):
        assert worker.medir(invalido) == recusado


def test_sem_numpy_o_motor_fica_indisponivel(tmp_path, monkeypatch):
    monkeypatch.setitem(sys.modules, "numpy", None)
    assert worker.medir(pedido(tmp_path / "a.wav")) == {"estado": "falha", "motivo": "motor_indisponivel"}


def test_protocolo_por_processo_nao_expoe_caminho(tmp_path):
    for entrada in (b"nao e json", json.dumps(pedido(tmp_path / "segredo.wav")).encode()):
        processo = subprocess.run(
            [sys.executable, str(WORKER_PATH)], input=entrada, capture_output=True, check=True, timeout=60,
        )
        assert json.loads(processo.stdout)["estado"] == "falha"
        assert b"segredo" not in processo.stdout + processo.stderr


def analisar(modo, arquivo, duracao):
    node = shutil.which("node")
    assert node, "o teste de ponta a ponta exige Node"
    processo = subprocess.run(
        [node, str(PONTE), sys.executable, modo, str(arquivo), str(duracao)],
        capture_output=True, check=True, timeout=120,
    )
    return json.loads(processo.stdout)


@pytest.mark.parametrize("centro", [250, 1000, 4000], ids=["250Hz", "1kHz", "4kHz"])
def test_ponta_a_ponta_realce_no_ruido_rosa_vira_corte(tmp_path, centro):
    arquivo = gravar(tmp_path / "realce.wav", ruido_rosa(10, realce=(centro, 9, 2)))
    saida = analisar("espectro", arquivo, 10)
    assert saida["calculo"]["situacao"] == "sugerida"
    corte = min(saida["calculo"]["bandas"], key=lambda b: b["ganhoDb"])
    erro_oitavas = math.log2(corte["frequenciaHz"] / centro)
    print(f"centro {centro} Hz: erro {erro_oitavas:+.3f} oitava, ganho {corte['ganhoDb']:+.2f} dB, Q {corte['q']:.2f}")
    assert abs(erro_oitavas) <= 1 / 6
    assert -10.5 <= corte["ganhoDb"] <= -6


def test_ponta_a_ponta_uivo_crescente_dispara(tmp_path):
    duracao, hz = 6, 2500
    nivel_db = -45 + 8 * tempo(duracao)
    uivo = math.sqrt(2) * 10 ** (np.minimum(nivel_db, -10) / 20) * np.sin(2 * np.pi * hz * tempo(duracao))
    arquivo = gravar(tmp_path / "uivo.wav", uivo + fundo(duracao))
    calculo = analisar("quadros", arquivo, duracao)["calculo"]
    assert len(calculo["avisos"]) == 1
    aviso = calculo["avisos"][0]
    erro_oitavas = math.log2(aviso["frequenciaHz"] / hz)
    print(f"uivo: erro {erro_oitavas:+.4f} oitava, {aviso['crescimentoDbPorS']:.2f} dB/s, {aviso['instanteS']:.2f} s")
    assert abs(erro_oitavas) <= 1 / 24
    assert aviso["crescimentoDbPorS"] == pytest.approx(8, abs=1)
    assert aviso["instanteS"] < 2.5


def test_ponta_a_ponta_nota_sustentada_nao_dispara(tmp_path):
    duracao = 6
    ataque = np.clip(tempo(duracao) / 0.05, 0, 1)
    nota = ataque * sum(seno(440 * n, duracao, 0.2 / n) for n in range(1, 7))
    arquivo = gravar(tmp_path / "nota.wav", nota + fundo(duracao))
    assert analisar("quadros", arquivo, duracao)["calculo"] == {"situacao": "analisada", "avisos": []}


def test_ponta_a_ponta_voz_sintetica_nao_dispara(tmp_path):
    """Fonte com 30 harmônicos, vibrato, três formantes e sílabas de nível variável."""
    duracao = 12
    t = tempo(duracao)
    fase = 2 * np.pi * np.cumsum(180 * (1 + 0.02 * np.sin(2 * np.pi * 5.5 * t))) / TAXA
    voz = np.zeros(len(t))
    for n in range(1, 31):
        formantes = sum(1 / (1 + ((180 * n - f) / 120) ** 2) for f in (700, 1200, 2600))
        voz += (0.15 + formantes) / n * np.sin(n * fase)
    silabas = np.clip(np.sin(2 * np.pi * 1.7 * t), 0, None) ** 0.5 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.23 * t))
    arquivo = gravar(tmp_path / "voz.wav", 0.2 * voz * silabas + fundo(duracao))
    assert analisar("quadros", arquivo, duracao)["calculo"] == {"situacao": "analisada", "avisos": []}


def test_ponta_a_ponta_silencio_nao_chega_ao_calculo(tmp_path):
    arquivo = gravar(tmp_path / "mudo.wav", np.zeros(8 * TAXA))
    for modo in ("espectro", "quadros"):
        assert analisar(modo, arquivo, 8) == {"estado": "silencioso", "calculo": None}
