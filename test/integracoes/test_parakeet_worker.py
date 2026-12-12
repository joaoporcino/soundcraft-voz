import importlib.util
import io
import struct
import sys
import wave
from pathlib import Path
from types import SimpleNamespace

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
    assert worker.transcrever(Modelo(), criar_wav(silencio=True)) == {"estado": "sem_fala"}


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


@pytest.mark.parametrize("taxa", [16000, 48000])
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
    def transcrever_fake(_modelo, dados):
        assert dados == b"pcm"
        return {"estado": "sem_fala"}
    monkeypatch.setattr(worker, "transcrever", transcrever_fake)
    entrada = io.BytesIO(struct.pack("<I", 3) + b"pcm")
    saida = io.BytesIO()
    monkeypatch.setattr(sys, "stdin", SimpleNamespace(buffer=entrada))
    monkeypatch.setattr(sys, "stdout", SimpleNamespace(buffer=saida))
    assert worker.executar(tmp_path) == 0
    assert saida.getvalue().decode("utf-8").splitlines() == ['{"estado":"pronto"}', '{"estado":"sem_fala"}']


def test_publica_utf8_explicitamente(monkeypatch):
    saida = io.BytesIO()
    monkeypatch.setattr(sys, "stdout", SimpleNamespace(buffer=saida))
    worker.publicar({"estado": "transcrito", "texto": "violão"})
    assert saida.getvalue().decode("utf-8") == '{"estado":"transcrito","texto":"violão"}\n'
