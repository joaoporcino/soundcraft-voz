import base64
import importlib.util
import io
import sys
import wave
from array import array
from pathlib import Path
from types import SimpleNamespace

import pytest


@pytest.fixture
def diagnostico(monkeypatch):
    backend = SimpleNamespace()
    monkeypatch.setitem(sys.modules, "numpy", SimpleNamespace())
    monkeypatch.setitem(sys.modules, "sounddevice", backend)
    arquivo = Path(__file__).resolve().parents[2] / "scripts" / "diagnostico-usb.py"
    spec = importlib.util.spec_from_file_location("diagnostico_usb", arquivo)
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo, backend


def executar(diagnostico, api="ASIO", perda=False, curto=False, taxa=16000, canal=2):
    modulo, backend = diagnostico
    configuracao = {}
    backend.query_hostapis = lambda: [{"name": api}]
    backend.query_devices = lambda: [{"name": "USB de teste", "hostapi": 0, "max_input_channels": 2,
                                      "default_samplerate": 16000}]
    backend.AsioSettings = lambda **kwargs: kwargs

    class Entrada:
        def __init__(self, **kwargs):
            configuracao.update(kwargs)
            self.samplerate = taxa

        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def read(self, quantidade):
            amostras = [-1234] if api == "ASIO" else [4321, -1234]
            dados = array("h", amostras * quantidade).tobytes()
            return (dados[:-2] if curto else dados), perda

    backend.RawInputStream = Entrada
    args = SimpleNamespace(
        listar=False, dispositivo="0", api=api, canal=canal, ao_vivo=False,
        amostragem=16000, duracao_ms=251, bloco_ms=100,
    )
    return modulo.capturar_trecho(args), configuracao


@pytest.mark.parametrize("api", ["ASIO", "Windows WASAPI"])
def test_seleciona_via_explicita_e_gera_pcm16_mono(diagnostico, api):
    resultado, config = executar(diagnostico, api=api)
    assert resultado["canal"] == 2
    assert resultado["quadros"] == 4016
    assert resultado["dispositivo"]["api"] == api
    assert config["channels"] == (1 if api == "ASIO" else 2)
    assert config["extra_settings"] == ({"channel_selectors": [1]} if api == "ASIO" else None)
    with wave.open(io.BytesIO(base64.b64decode(resultado["wav_base64"]))) as wav:
        assert (wav.getnchannels(), wav.getsampwidth(), wav.getframerate(), wav.getnframes()) == (1, 2, 16000, 4016)
        assert wav.readframes(4016) == (-1234).to_bytes(2, "little", signed=True) * 4016


@pytest.mark.parametrize(("opcoes", "motivo"), [
    ({"perda": True}, "descontinuidade_de_captura"),
    ({"curto": True}, "bloco_de_captura_incompleto"),
    ({"taxa": 44100}, "formato_de_captura_invalido"),
    ({"canal": 3}, "canal_fora_da_faixa"),
])
def test_perda_ou_formato_invalido_impedem_publicar_wav(diagnostico, opcoes, motivo):
    with pytest.raises(ValueError, match=f"^{motivo}$"):
        executar(diagnostico, **opcoes)


@pytest.mark.parametrize("api", ["Windows DirectSound", "Windows WDM-KS"])
def test_recusa_api_sem_leitura_bloqueante_antes_de_abrir(diagnostico, api):
    modulo, backend = diagnostico
    with pytest.raises(ValueError, match="api_sem_leitura_bloqueante"):
        executar(diagnostico, api=api)
    args = SimpleNamespace(
        dispositivo="0", api=api, canal=1, canais=None, amostragem=16000, duracao_ms=251, bloco_ms=100,
    )
    backend.RawInputStream = backend.InputStream = lambda **_: pytest.fail("abriu o dispositivo")
    with pytest.raises(ValueError, match="api_sem_leitura_bloqueante"):
        modulo.medir_niveis(args)
