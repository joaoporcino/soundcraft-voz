import importlib.util
import io
import struct
import sys
import wave
from pathlib import Path
from types import SimpleNamespace

import numpy as np
import pytest

WORKER_PATH = Path(__file__).parents[2] / "src" / "integracoes" / "adapters" / "parakeet-worker.py"
SPEC = importlib.util.spec_from_file_location("parakeet_worker", WORKER_PATH)
worker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(worker)


def criar_wav(*, taxa=16000, canais=1, largura=2, quadros=None, silencio=False):
    quadros = taxa // 2 if quadros is None else quadros
    amostra = b"\x00\x00" if silencio else b"\x01\x00"
    dados = amostra * quadros * canais if largura == 2 else b"\x01" * quadros * canais
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(canais)
        wav.setsampwidth(largura)
        wav.setframerate(taxa)
        wav.writeframes(dados)
    return buffer.getvalue()


def criar_modelo(tmp_path):
    for nome in worker.ARQUIVOS_MODELO:
        (tmp_path / nome).touch()
    return tmp_path


def instalar_runtime(monkeypatch, reconhecido="texto teste"):
    chamadas = {}

    class Modelo:
        def recognize(self, audio, **kwargs):
            chamadas["audio"] = audio
            chamadas["kwargs"] = kwargs
            return reconhecido

    class Loader:
        @staticmethod
        def load_model(*args, **kwargs):
            chamadas["load"] = (args, kwargs)
            return Modelo()

    class Options:
        pass

    monkeypatch.setitem(sys.modules, "onnx_asr", Loader)
    monkeypatch.setitem(sys.modules, "onnxruntime", SimpleNamespace(SessionOptions=Options))
    return chamadas


@pytest.mark.parametrize(
    "dados",
    [b"", b"not wav", criar_wav(canais=2), criar_wav(largura=1), criar_wav(taxa=22050),
     criar_wav(quadros=0), criar_wav(taxa=16000, quadros=30 * 16000 + 1)],
    ids=["vazio", "malformado", "estereo", "8-bits", "taxa", "sem-quadros", "duracao"],
)
def test_rejeita_audio_invalido_antes_de_inferir(dados):
    assert worker.transcrever(object(), dados) == {"estado": "falha", "motivo": "audio_invalido"}


def test_rejeita_audio_acima_limite():
    assert worker.transcrever(object(), b"x" * (worker.LIMITE_BYTES + 1)) == {
        "estado": "falha", "motivo": "audio_invalido"
    }


def test_silencio_digital_nao_chama_modelo(monkeypatch):
    class Modelo:
        def recognize(self, *_args, **_kwargs):
            pytest.fail("silêncio digital não deve inferir")
    for perfil in worker.PERFIS_AUDIO:
        assert worker.transcrever(Modelo(), criar_wav(silencio=True), perfil) == {"estado": "sem_fala"}


def test_ganho_experimental_preserva_original_e_restringe_pico():
    amostras = [-0.02, 0.0, 0.02]
    assert worker.aplicar_perfil(amostras, 16000, "original") is amostras
    assert worker.aplicar_perfil(amostras, 16000, "ganho") == pytest.approx(
        [valor * 10 ** (6 / 20) for valor in amostras]
    )
    assert amostras == [-0.02, 0.0, 0.02]
    for perfil in ("ganho", "ganho-compressao"):
        saida = worker.aplicar_perfil([-0.99, 0.5, 0.0], 48000, perfil)
        assert max(map(abs, saida)) == pytest.approx(10 ** (-1 / 20))
        assert saida[0] < 0 < saida[1]
        assert saida[2] == 0.0


def test_compressao_leve_atenua_trecho_forte_e_preserva_quadros():
    amostras = [0.02] * 1000 + [0.2] * 6000 + [0.02] * 12000
    ganho = worker.aplicar_perfil(amostras, 16000, "ganho")
    compressao = worker.aplicar_perfil(amostras, 16000, "ganho-compressao")
    assert len(compressao) == len(amostras)
    assert compressao[:1000] == ganho[:1000]
    assert 0 < compressao[6999] < ganho[6999]
    assert compressao[7000] < compressao[-1]
    assert compressao[-1] == pytest.approx(ganho[-1], abs=0.0001)


def test_inferencia_recebe_amostras_com_ganho(monkeypatch):
    class Amostras(list):
        def astype(self, _tipo):
            return self

        def __truediv__(self, divisor):
            return [valor / divisor for valor in self]

    monkeypatch.setitem(sys.modules, "numpy", SimpleNamespace(
        frombuffer=lambda pcm, **_kwargs: Amostras(valor for (valor,) in struct.iter_unpack("<h", pcm)),
        float32="float32",
    ))
    chamadas = []

    class Modelo:
        def recognize(self, audio, sample_rate):
            chamadas.append((audio, sample_rate))
            return "frase"

    assert worker.transcrever(Modelo(), criar_wav(quadros=4), "ganho") == {
        "estado": "transcrito", "texto": "frase",
    }
    assert chamadas == [([10 ** (6 / 20) / 32768] * 4, 16000)]


def test_carga_usa_parakeet_int8_cpu_e_quatro_threads(tmp_path, monkeypatch):
    chamadas = instalar_runtime(monkeypatch)
    modelo, erro = worker.carregar(criar_modelo(tmp_path))
    assert erro is None
    assert modelo is not None
    args, kwargs = chamadas["load"]
    assert args == ("nemo-conformer-tdt",)
    assert kwargs["path"] == str(tmp_path)
    assert kwargs["quantization"] == "int8"
    assert kwargs["providers"] == ["CPUExecutionProvider"]
    assert kwargs["sess_options"].intra_op_num_threads == 4
    assert kwargs["sess_options"].inter_op_num_threads == 1


@pytest.mark.parametrize("taxa", [16000, 44100, 48000])
def test_inferencia_converte_pcm16_e_retorna_texto(taxa, monkeypatch):
    chamadas = {}

    class Amostras:
        dtype = SimpleNamespace(name="float32")

        def astype(self, _tipo):
            return self

        def __truediv__(self, _divisor):
            return self

    monkeypatch.setitem(sys.modules, "numpy", SimpleNamespace(
        frombuffer=lambda dados, dtype: (chamadas.update({"pcm": dados, "dtype": dtype}) or Amostras()),
        float32="float32",
    ))
    class Modelo:
        def recognize(self, audio, **kwargs):
            chamadas["audio"] = audio
            chamadas["kwargs"] = kwargs
            return "  Texto reconhecido  "
    assert worker.transcrever(Modelo(), criar_wav(taxa=taxa)) == {
        "estado": "transcrito", "texto": "Texto reconhecido"
    }
    assert chamadas["kwargs"] == {"sample_rate": taxa}
    assert chamadas["audio"].dtype.name == "float32"
    assert chamadas["dtype"] == "<i2"


def test_modelo_ausente_e_detectado(tmp_path, monkeypatch):
    monkeypatch.setitem(sys.modules, "onnx_asr", None)
    assert worker.carregar(tmp_path) == (None, {"estado": "falha", "motivo": "modelo_ausente"})


def test_audio_pcm_truncado_e_rejeitado():
    wav = criar_wav()
    assert worker.transcrever(object(), wav[:-2]) == {"estado": "falha", "motivo": "audio_invalido"}


def test_erro_de_inferencia_e_neutro():
    class Modelo:
        def recognize(self, *_args, **_kwargs):
            raise RuntimeError("detalhe interno")
    assert worker.transcrever(Modelo(), criar_wav()) == {"estado": "falha", "motivo": "falha_execucao"}


def test_retorno_none_nao_e_convertido_em_texto(monkeypatch):
    class Amostras:
        def astype(self, _tipo):
            return self

        def __truediv__(self, _divisor):
            return self

    class Modelo:
        def recognize(self, *_args, **_kwargs):
            return None
    monkeypatch.setitem(sys.modules, "numpy", SimpleNamespace(
        frombuffer=lambda *_args, **_kwargs: Amostras(),
        float32="float32",
    ))
    assert worker.transcrever(Modelo(), criar_wav()) == {"estado": "falha", "motivo": "falha_execucao"}


def test_protocolo_persistente_lida_com_quadro_binario_exato(monkeypatch, tmp_path):
    monkeypatch.setattr(worker, "carregar", lambda _pasta: (object(), None))
    def transcrever_fake(_modelo, dados, perfil):
        assert dados == b"pcm"
        assert perfil == "ganho"
        return {"estado": "sem_fala"}
    monkeypatch.setattr(worker, "transcrever", transcrever_fake)
    entrada = io.BytesIO(struct.pack("<I", 3) + b"pcm")
    saida = io.BytesIO()
    monkeypatch.setattr(sys, "stdin", SimpleNamespace(buffer=entrada))
    monkeypatch.setattr(sys, "stdout", SimpleNamespace(buffer=saida))
    assert worker.executar(tmp_path, "ganho") == 0
    assert saida.getvalue().decode("utf-8").splitlines() == ['{"estado":"pronto"}', '{"estado":"sem_fala"}']


def test_publica_utf8_explicitamente(monkeypatch):
    saida = io.BytesIO()
    monkeypatch.setattr(sys, "stdout", SimpleNamespace(buffer=saida))
    worker.publicar({"estado": "transcrito", "texto": "violão"})
    assert saida.getvalue().decode("utf-8") == '{"estado":"transcrito","texto":"violão"}\n'


TAXAS = [16000, 48000]


def seno(frequencia, rms_dbfs, taxa=16000, segundos=1.0):
    tempo = np.arange(int(taxa * segundos)) / taxa
    amplitude = 10 ** (rms_dbfs / 20) * np.sqrt(2)
    return (amplitude * np.sin(2 * np.pi * frequencia * tempo)).astype(np.float32)


def rms_dbfs(amostras):
    # Descarta o transitório inicial do passa-alta.
    estavel = np.asarray(amostras, dtype=np.float64)[len(amostras) // 4:]
    return 10 * np.log10(np.mean(estavel ** 2))


@pytest.mark.parametrize("taxa", TAXAS)
@pytest.mark.parametrize("nivel", [-55, -52, -50, -40, -30, -20, -16])
def test_adaptativo_leva_o_trecho_ao_alvo(taxa, nivel):
    amostras = seno(1000, nivel, taxa)
    copia = amostras.copy()
    saida = worker.aplicar_perfil(amostras, taxa, "adaptativo")
    assert rms_dbfs(saida) == pytest.approx(-20, abs=0.1)
    assert saida.shape == amostras.shape
    assert saida.dtype == np.float32
    assert np.array_equal(amostras, copia)


def test_adaptativo_limita_o_ganho_entre_menos_6_e_mais_36_db():
    baixo = worker.aplicar_perfil(seno(1000, -65), 16000, "adaptativo")
    assert rms_dbfs(baixo) == pytest.approx(-65 + 36, abs=0.1)
    alto = worker.aplicar_perfil(seno(1000, -6), 16000, "adaptativo")
    assert rms_dbfs(alto) == pytest.approx(-6 - 6, abs=0.1)


def test_adaptativo_ignora_pausas_na_medida_do_nivel():
    amostras = np.concatenate([np.zeros(48000, dtype=np.float32), seno(1000, -32)])
    saida = worker.aplicar_perfil(amostras, 16000, "adaptativo")
    assert rms_dbfs(saida[48000:]) == pytest.approx(-20, abs=0.1)


@pytest.mark.parametrize("taxa", TAXAS)
def test_adaptativo_atenua_40_hz_com_o_passa_alta(taxa):
    # -60 dBFS atenuado pelo filtro fica abaixo do piso: não há normalização.
    saida = worker.aplicar_perfil(seno(40, -60, taxa), taxa, "adaptativo")
    assert rms_dbfs(saida) == pytest.approx(-60 - 12.3, abs=0.2)


def test_adaptativo_nao_conta_o_ruido_das_pausas_no_nivel():
    amostras = np.concatenate([seno(1000, -65, segundos=3), seno(1000, -35)])
    saida = worker.aplicar_perfil(amostras, 16000, "adaptativo")
    assert rms_dbfs(saida[48000:]) == pytest.approx(-20, abs=0.1)


def test_adaptativo_mede_a_fala_apesar_de_um_estalo():
    amostras = seno(1000, -52, segundos=3)
    amostras[16000:16320] += seno(1000, -20, segundos=0.02)
    saida = worker.aplicar_perfil(amostras, 16000, "adaptativo")
    ganho = rms_dbfs(saida[32000:]) + 52
    assert 15 < ganho < 32.1
    assert np.max(np.abs(saida)) <= 10 ** (-1 / 20) + 1e-6


def test_adaptativo_respeita_o_pico_de_menos_1_dbfs():
    amostras = seno(1000, -35)
    amostras[8000] = 0.9
    saida = worker.aplicar_perfil(amostras, 16000, "adaptativo")
    assert np.max(np.abs(saida)) == pytest.approx(10 ** (-1 / 20), abs=1e-6)


def test_adaptativo_nao_amplifica_silencio_nem_ruido_abaixo_do_piso():
    silencio = np.zeros(16000, dtype=np.float32)
    assert np.array_equal(worker.aplicar_perfil(silencio, 16000, "adaptativo"), silencio)
    ruido = seno(1000, -75)
    saida = worker.aplicar_perfil(ruido, 16000, "adaptativo")
    assert rms_dbfs(saida) == pytest.approx(-75, abs=0.1)


@pytest.mark.parametrize("taxa", TAXAS)
def test_adaptativo_entrega_ao_modelo_a_mesma_taxa_quadros_e_via(taxa):
    chamadas = []

    class Modelo:
        def recognize(self, audio, sample_rate):
            chamadas.append((audio.shape, audio.dtype.name, sample_rate))
            return "frase"

    wav = criar_wav(taxa=taxa, quadros=taxa // 4)
    assert worker.transcrever(Modelo(), wav, "adaptativo") == {"estado": "transcrito", "texto": "frase"}
    assert chamadas == [((taxa // 4,), "float32", taxa)]
