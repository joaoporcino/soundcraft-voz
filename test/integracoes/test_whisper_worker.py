import importlib.util
import io
import json
import subprocess
import sys
import types
import wave
from pathlib import Path
from types import SimpleNamespace

import pytest

WORKER_PATH = (
    Path(__file__).parents[2]
    / "src"
    / "integracoes"
    / "adapters"
    / "whisper-worker.py"
)
SPEC = importlib.util.spec_from_file_location("whisper_worker", WORKER_PATH)
worker = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(worker)


def criar_wav(*, taxa=16000, canais=1, largura=2, quadros=None):
    quadros = taxa // 2 if quadros is None else quadros
    conteudo = b"\x01\x00" * quadros * canais if largura == 2 else b"\x01" * quadros * canais
    buffer = io.BytesIO()
    with wave.open(buffer, "wb") as wav:
        wav.setnchannels(canais)
        wav.setsampwidth(largura)
        wav.setframerate(taxa)
        wav.writeframes(conteudo)
    return buffer.getvalue()


def criar_modelo(tmp_path):
    for nome in worker.ARQUIVOS_MODELO:
        (tmp_path / nome).touch()
    return tmp_path


def instalar_motor(monkeypatch, *, modelo=None, erro_importacao=None):
    if erro_importacao:
        original = __import__

        def importar(nome, *args, **kwargs):
            if nome == "faster_whisper":
                raise erro_importacao
            return original(nome, *args, **kwargs)

        monkeypatch.setattr("builtins.__import__", importar)
        return
    monkeypatch.setitem(
        sys.modules,
        "faster_whisper",
        types.SimpleNamespace(WhisperModel=modelo),
    )


@pytest.mark.parametrize(
    "dados",
    [
        b"",
        b"not a wav",
        criar_wav(canais=2),
        criar_wav(largura=1),
        criar_wav(taxa=22050),
        criar_wav(quadros=0),
        criar_wav(taxa=16000, quadros=30 * 16000 + 1),
    ],
    ids=["vazio", "malformado", "estereo", "8-bits", "taxa", "sem-quadros", "duracao"],
)
def test_rejeita_audio_fora_do_contrato_antes_de_carregar_modelo(tmp_path, dados):
    assert worker.transcrever(dados, tmp_path) == {
        "estado": "falha",
        "motivo": "audio_invalido",
    }


def test_rejeita_audio_acima_do_limite(tmp_path):
    assert worker.transcrever(b"x" * (worker.LIMITE_BYTES + 1), tmp_path) == {
        "estado": "falha",
        "motivo": "audio_invalido",
    }


def test_modelo_ausente_e_reportado_sem_importar_motor(tmp_path, monkeypatch):
    monkeypatch.setitem(sys.modules, "faster_whisper", None)
    assert worker.transcrever(criar_wav(), tmp_path) == {
        "estado": "falha",
        "motivo": "modelo_ausente",
    }


@pytest.mark.parametrize("erro", [ImportError, OSError])
def test_motor_indisponivel(tmp_path, monkeypatch, erro):
    instalar_motor(monkeypatch, erro_importacao=erro)
    assert worker.transcrever(criar_wav(), criar_modelo(tmp_path)) == {
        "estado": "falha",
        "motivo": "motor_indisponivel",
    }


@pytest.mark.parametrize("erro", [ValueError, RuntimeError, OSError])
def test_modelo_invalido(tmp_path, monkeypatch, erro):
    def falhar(*args, **kwargs):
        raise erro("detalhe interno")

    instalar_motor(monkeypatch, modelo=falhar)
    assert worker.transcrever(criar_wav(), criar_modelo(tmp_path)) == {
        "estado": "falha",
        "motivo": "modelo_invalido",
    }


def test_inferencia_usa_configuracao_local_e_junta_segmentos(tmp_path, monkeypatch):
    chamadas = {}

    class Modelo:
        def __init__(self, *args, **kwargs):
            chamadas["modelo"] = (args, kwargs)

        def transcribe(self, audio, **kwargs):
            chamadas["inferir"] = (audio, kwargs)
            return iter([SimpleNamespace(text="  Olá "), SimpleNamespace(text=" mundo!  ")]), None

    instalar_motor(monkeypatch, modelo=Modelo)
    pasta = criar_modelo(tmp_path)
    assert worker.transcrever(criar_wav(taxa=48000), pasta) == {
        "estado": "transcrito",
        "texto": "Olá mundo!",
    }
    args, config = chamadas["modelo"]
    assert args == (str(pasta),)
    assert config == {"device": "cpu", "compute_type": "int8", "local_files_only": True}
    audio, config = chamadas["inferir"]
    assert isinstance(audio, io.BytesIO)
    with wave.open(audio, "rb") as wav:
        assert wav.getframerate() == 48000
    assert config == {
        "language": "pt",
        "beam_size": 1,
        "vad_filter": True,
        "condition_on_previous_text": False,
    }


@pytest.mark.parametrize("erro", [ValueError, RuntimeError, OSError])
def test_falha_de_inferencia_nao_expoe_mensagem_bruta(tmp_path, monkeypatch, erro):
    class Modelo:
        def __init__(self, *args, **kwargs):
            pass

        def transcribe(self, *args, **kwargs):
            raise erro("caminho privado ou detalhe do runtime")

    instalar_motor(monkeypatch, modelo=Modelo)
    assert worker.transcrever(criar_wav(), criar_modelo(tmp_path)) == {
        "estado": "falha",
        "motivo": "falha_execucao",
    }


def test_segmentos_em_branco_resultam_em_sem_fala(tmp_path, monkeypatch):
    class Modelo:
        def __init__(self, *args, **kwargs):
            pass

        def transcribe(self, *args, **kwargs):
            return iter([SimpleNamespace(text=" "), SimpleNamespace(text="\n")]), None

    instalar_motor(monkeypatch, modelo=Modelo)
    assert worker.transcrever(criar_wav(), criar_modelo(tmp_path)) == {"estado": "sem_fala"}

@pytest.mark.parametrize(
    ("dados", "motivo"),
    [(criar_wav(), "modelo_ausente"), (criar_wav(canais=2), "audio_invalido")],
    ids=["pcm-mono", "estereo"],
)
def test_wav_sintetico_passa_pela_composicao_ate_o_worker_real(tmp_path, dados, motivo):
    raiz = WORKER_PATH.parents[3]
    caminho = tmp_path / "trecho.wav"
    caminho.write_bytes(dados)
    codigo = """
import { transcreverAudioLocal } from "./src/aplicacao/composicao-transcricao-local.js";
const [python, arquivo, modelo] = process.argv.slice(1);
const resultado = await transcreverAudioLocal(
  { arquivo, modelo, consentimento: true, prazoMs: 15_000 }, { python },
);
console.log(JSON.stringify(resultado));
"""
    resultado = subprocess.run(
        ["node", "--input-type=module", "-e", codigo, sys.executable, str(caminho), str(tmp_path)],
        cwd=raiz,
        stdin=subprocess.DEVNULL,
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
        timeout=30,
    )
    resposta = json.loads(resultado.stdout)
    assert resposta.pop("solicitacao")
    assert resposta == {"estado": "falha", "motivo": motivo}
