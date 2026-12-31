import importlib.util
import io
import json
import struct
import threading
import time
from array import array
from pathlib import Path
from types import SimpleNamespace

import pytest

ARQUIVO = Path(__file__).resolve().parents[2] / "scripts" / "captura-continua.py"
spec = importlib.util.spec_from_file_location("captura_continua", ARQUIVO)
modulo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modulo)


class Comandos:
    """Entrada padrão controlada: entrega as linhas dadas e só termina quando liberada."""

    def __init__(self, *linhas):
        self.linhas = list(linhas)
        self.fim = threading.Event()

    def readline(self):
        if self.linhas:
            return self.linhas.pop(0)
        self.fim.wait(5)
        return b""


class Estado:
    def __init__(self, estouro=False):
        self.input_overflow = estouro


class Fluxo:
    """Entrega os blocos pelo callback já no início. Com `acaba`, o driver encerra o fluxo sozinho."""

    samplerate = 48000.0

    def __init__(self, blocos, perdas=(), acaba=True):
        self.blocos = list(blocos)
        self.perdas = perdas
        self.acaba = acaba
        self.iniciado = self.fechado = self.lidos = 0
        self.ao_receber = self.ao_terminar = None

    def entregar(self, dados):
        self.lidos += 1
        self.ao_receber(dados, 2, None, Estado(self.lidos in self.perdas))

    def start(self):
        self.iniciado += 1
        for bloco in self.blocos:
            self.entregar(bloco)
        if self.acaba:
            self.ao_terminar()

    def close(self):
        self.fechado += 1
        self.ao_terminar()


class Fonte:
    def __init__(self, fluxo=None, api="Windows WASAPI", canais=4):
        self.fluxo = fluxo
        self.entrada = {"indice": 3, "nome": "USB de teste", "api": api, "canais": canais}
        self.aberturas = []

    def listar(self):
        return [self.entrada]

    def abrir(self, **kwargs):
        self.aberturas.append(kwargs)
        if self.fluxo:
            self.fluxo.ao_receber, self.fluxo.ao_terminar = kwargs["ao_receber"], kwargs["ao_terminar"]
        return self.fluxo


def pedido(api="Windows WASAPI", canais=(4, 2), **formato):
    return json.dumps({
        "entrada": f"3|{api}|USB de teste", "canais": list(canais),
        "formato": {"taxa": 48000, "representacao": "int16", "quadrosPorBloco": 2, **formato},
    })


def quadros(dados):
    fluxo = io.BytesIO(dados)
    lidos = []
    while cabecalho := fluxo.read(5):
        tamanho = struct.unpack("<I", cabecalho[1:])[0]
        conteudo = fluxo.read(tamanho)
        assert len(conteudo) == tamanho
        lidos.append((cabecalho[:1], conteudo))
    return lidos


def executar(argv, fonte, comandos):
    saida = io.BytesIO()
    codigo = modulo.main(argv, criar_fonte=lambda: fonte, comandos=comandos, saida=saida)
    return codigo, quadros(saida.getvalue())


def controle(quadro):
    assert quadro[0] == b"J"
    return json.loads(quadro[1])


def test_lista_entradas_sem_abrir_fluxo():
    fonte = Fonte()
    codigo, saida = executar(["--listar"], fonte, Comandos())
    assert codigo == 0
    assert controle(saida[0]) == {"tipo": "entradas", "entradas": [{
        "identificador": "3|Windows WASAPI|USB de teste", "nome": "USB de teste",
        "api": "Windows WASAPI", "canais": 4, "taxas": None,
    }]}
    assert fonte.aberturas == []


@pytest.mark.parametrize(("api", "tipo", "representacao"), [
    ("Windows WASAPI", "h", "int16"), ("ASIO", "h", "int16"), ("Windows WASAPI", "f", "float32"),
], ids=["wasapi", "asio", "float32"])
def test_enquadra_blocos_com_as_vias_pedidas_na_ordem(api, tipo, representacao):
    asio = api == "ASIO"
    # No ASIO o driver já devolve somente as vias pedidas, na ordem pedida.
    intercalado = [40, 20, 41, 21] if asio else [10, 20, 30, 40, 11, 21, 31, 41]
    bloco = array(tipo, intercalado).tobytes()
    fluxo = Fluxo([bloco, bloco], perdas=(2,))
    fonte = Fonte(fluxo, api=api)
    comandos = Comandos(b"iniciar\n")

    codigo, saida = executar(["--abrir", pedido(api, representacao=representacao)], fonte, comandos)
    comandos.fim.set()

    assert fonte.aberturas[0]["canais_abertos"] == (2 if asio else 4)
    assert fonte.aberturas[0]["asio_canais"] == ([3, 1] if asio else None)
    assert controle(saida[0]) == {"tipo": "aberta", "formato": {
        "taxa": 48000, "representacao": representacao, "quadrosPorBloco": 2, "canais": 2,
    }}
    esperado = array(tipo, [40, 20, 41, 21]).tobytes()
    assert saida[1] == (b"B", struct.pack("<IB", 1, 0) + esperado)
    assert saida[2] == (b"B", struct.pack("<IB", 2, 1) + esperado)
    assert controle(saida[3]) == {"tipo": "falha", "motivo": "falha_dispositivo_audio"}
    assert codigo == 1
    assert fluxo.fechado == 1


def test_bloco_incompleto_segue_somente_com_quadros_inteiros():
    fluxo = Fluxo([array("h", [10, 20, 30, 40, 11, 21, 31]).tobytes()])
    comandos = Comandos(b"iniciar\n")
    _, saida = executar(["--abrir", pedido()], Fonte(fluxo), comandos)
    comandos.fim.set()
    assert saida[1][1][5:] == array("h", [40, 20]).tobytes()


@pytest.mark.parametrize("texto", [
    "nao-e-json",
    "{}",
    pedido(canais=()),
    pedido(canais=(0,)),
    pedido(canais=(2, 2)),
    pedido(canais=(5,)),
    pedido(taxa=7999),
    pedido(representacao="int24"),
    pedido(quadrosPorBloco=48001),
    pedido(quadrosPorBloco=True),
], ids=[
    "json_invalido", "sem_campos", "sem_vias", "via_zero", "via_repetida", "via_ausente", "taxa", "representacao",
    "quadros_demais", "quadros_booleano",
])
def test_recusa_formato_sem_abrir_o_dispositivo(texto):
    fonte = Fonte()
    codigo, saida = executar(["--abrir", texto], fonte, Comandos())
    assert codigo == 1
    assert [controle(quadro) for quadro in saida] == [{"tipo": "falha", "motivo": "formato_invalido"}]
    assert fonte.aberturas == []


def test_entrada_que_mudou_na_descoberta_nao_tem_substituto():
    fonte = Fonte(api="MME")
    _, saida = executar(["--abrir", pedido()], fonte, Comandos())
    assert controle(saida[0]) == {"tipo": "falha", "motivo": "dispositivo_ausente"}
    assert fonte.aberturas == []


def test_fim_da_entrada_antes_de_iniciar_fecha_sem_capturar():
    fluxo = Fluxo([])
    codigo, saida = executar(["--abrir", pedido()], Fonte(fluxo), Comandos(b""))
    assert codigo == 0
    assert [controle(quadro)["tipo"] for quadro in saida] == ["aberta"]
    assert (fluxo.iniciado, fluxo.lidos, fluxo.fechado) == (0, 0, 1)


def test_fim_da_entrada_durante_a_entrega_encerra_sem_falha_e_fecha_o_fluxo():
    comandos = Comandos(b"iniciar\n")
    bloco = array("h", [0] * 8).tobytes()

    class Continuo(Fluxo):
        def start(self):
            self.iniciado += 1
            self.parar = threading.Event()

            def entregar():
                while not self.parar.is_set():
                    self.entregar(bloco)
                    if self.lidos == 3:
                        comandos.fim.set()
                    time.sleep(0.001)

            self.thread = threading.Thread(target=entregar)
            self.thread.start()

        def close(self):
            self.parar.set()
            self.thread.join()
            super().close()

    fluxo = Continuo([], acaba=False)
    codigo, saida = executar(["--abrir", pedido()], Fonte(fluxo), comandos)
    assert codigo == 0
    assert [tipo for tipo, _ in saida[1:]] == [b"B"] * (len(saida) - 1)
    assert (fluxo.iniciado, fluxo.fechado) == (1, 1)


def test_fim_do_fluxo_sem_pedido_entrega_a_fila_e_vira_falha():
    fluxo = Fluxo([array("h", [0] * 8).tobytes()] * 3)
    comandos = Comandos(b"iniciar\n")
    codigo, saida = executar(["--abrir", pedido()], Fonte(fluxo), comandos)
    comandos.fim.set()
    assert codigo == 1
    assert [tipo for tipo, _ in saida] == [b"J", b"B", b"B", b"B", b"J"]
    assert controle(saida[-1]) == {"tipo": "falha", "motivo": "falha_dispositivo_audio"}


def test_fila_cheia_descarta_sem_bloquear_o_callback_e_marca_perda_no_proximo(monkeypatch):
    monkeypatch.setattr(modulo, "FILA_BLOCOS", 2)
    bloco = array("h", [0] * 8).tobytes()
    fluxo = Fluxo([bloco] * 4, acaba=False)

    class Saida(io.BytesIO):
        """Depois do primeiro bloco escrito há uma vaga: chega mais um e o driver encerra."""

        def flush(self):
            if self.getvalue().count(b"B\x0d\x00\x00\x00") == 1 and fluxo.lidos == 4:
                fluxo.entregar(bloco)
                fluxo.ao_terminar()

    saida = Saida()
    comandos = Comandos(b"iniciar\n")
    modulo.main(["--abrir", pedido()], criar_fonte=lambda: Fonte(fluxo), comandos=comandos, saida=saida)
    comandos.fim.set()
    entregues = [struct.unpack("<IB", conteudo[:5]) for tipo, conteudo in quadros(saida.getvalue()) if tipo == b"B"]
    assert entregues == [(1, 0), (2, 0), (3, 1)]


def test_fonte_real_abre_com_callback_e_aviso_de_fim():
    pedidos = []
    fonte = object.__new__(modulo.FonteSounddevice)
    sd = type("Sd", (), {"RawInputStream": staticmethod(lambda **kwargs: pedidos.append(kwargs))})
    fonte.diagnostico = type("Diagnostico", (), {"sd": sd})
    fonte.abrir(
        indice=1, asio_canais=None, canais_abertos=2, taxa=16000, representacao="int16", quadros=1600,
        ao_receber=print, ao_terminar=repr,
    )
    assert (pedidos[0]["callback"], pedidos[0]["finished_callback"]) == (print, repr)


def test_fonte_real_indisponivel_e_informada_sem_texto_do_driver():
    def falhar():
        raise modulo.Recusa("backend_indisponivel")

    saida = io.BytesIO()
    assert modulo.main(["--listar"], criar_fonte=falhar, comandos=Comandos(), saida=saida) == 1
    assert controle(quadros(saida.getvalue())[0]) == {"tipo": "falha", "motivo": "backend_indisponivel"}


class FonteDeTaxas(Fonte):
    def __init__(self, entradas, aceitas, presas=()):
        super().__init__()
        self.entradas, self.aceitas, self.presas = entradas, aceitas, presas
        self.consultas = []
        self.solta = threading.Event()

    def listar(self):
        return self.entradas

    def aceita(self, entrada, taxa):
        self.consultas.append((entrada["indice"], taxa))
        if entrada["indice"] in self.presas:
            self.solta.wait(30)
        return taxa in self.aceitas.get(entrada["indice"], ())


def entrada(indice, api="Windows WASAPI", padrao=False):
    return {"indice": indice, "nome": f"Entrada {indice}", "api": api, "canais": 2, "padrao_api": padrao}


def test_listagem_informa_taxas_aceitas_e_o_padrao_do_windows_sem_abrir_fluxo():
    fonte = FonteDeTaxas(
        [entrada(1, padrao=True), entrada(2, api="ASIO", padrao=True), entrada(3)],
        {1: (48000,), 2: (44100, 48000)},
    )
    _, saida = executar(["--listar"], fonte, Comandos())
    lidas = controle(saida[0])["entradas"]
    assert [(item["taxas"], item.get("padrao")) for item in lidas] == [
        ([48000], True), ([48000, 44100], None), ([], None),
    ]
    assert fonte.aberturas == []


@pytest.mark.parametrize("resultado", [0, 1, -1])
def test_asio_windows_inicializa_com_na_thread_da_consulta(monkeypatch, resultado):
    chamadas = []
    principal = threading.current_thread()

    def iniciar(_reservado, modo):
        chamadas.append(("iniciar", threading.current_thread(), modo))
        return resultado

    com = SimpleNamespace(CoInitializeEx=iniciar,
                          CoUninitialize=lambda: chamadas.append(("liberar", threading.current_thread())))
    monkeypatch.setattr(modulo, "sys", SimpleNamespace(platform="win32"))
    monkeypatch.setattr(modulo.ctypes, "WinDLL", lambda nome: com, raising=False)
    dispositivo = entrada(1, api="Asio")
    fonte = FonteDeTaxas([dispositivo], {1: (48000,)})
    taxas = modulo.consultar_taxas(fonte, dispositivo, 1)
    thread = chamadas[0][1]
    assert thread is not principal
    assert chamadas[0] == ("iniciar", thread, 2)
    if resultado < 0:
        assert taxas is None and not fonte.consultas and len(chamadas) == 1
    else:
        assert taxas == [48000]
        assert chamadas[1:] == [("liberar", thread)]


def test_asio_libera_com_mesmo_se_consulta_de_formato_falhar(monkeypatch):
    chamadas = []
    com = SimpleNamespace(CoInitializeEx=lambda *_: 0, CoUninitialize=lambda: chamadas.append("liberou"))
    monkeypatch.setattr(modulo, "sys", SimpleNamespace(platform="win32"))
    monkeypatch.setattr(modulo.ctypes, "WinDLL", lambda _nome: com, raising=False)
    fonte = SimpleNamespace(aceita=lambda *_: (_ for _ in ()).throw(RuntimeError("driver indisponível")))
    assert modulo.consultar_taxas(fonte, entrada(1, api="ASIO"), 1) is None
    assert chamadas == ["liberou"]


@pytest.mark.parametrize("api", ["Windows WASAPI", None])
def test_outra_api_no_windows_nao_inicializa_com(monkeypatch, api):
    monkeypatch.setattr(modulo, "sys", SimpleNamespace(platform="win32"))
    monkeypatch.setattr(modulo.ctypes, "WinDLL", lambda _nome: pytest.fail("COM não deve ser chamado"), raising=False)
    dispositivo = entrada(1, api=api)
    fonte = FonteDeTaxas([dispositivo], {1: (48000,)})
    assert modulo.consultar_taxas(fonte, dispositivo, 1) == [48000]


def test_driver_sem_resposta_nao_trava_a_listagem(monkeypatch):
    monkeypatch.setattr(modulo, "PRAZO_CONSULTA_S", 0.05)
    fonte = FonteDeTaxas([entrada(1), entrada(2)], {2: (16000,)}, presas=(1,))
    inicio = time.monotonic()
    _, saida = executar(["--listar"], fonte, Comandos())
    fonte.solta.set()
    assert time.monotonic() - inicio < 5
    assert [item["taxas"] for item in controle(saida[0])["entradas"]] == [None, [16000]]


def test_fonte_real_consulta_o_formato_sem_criar_fluxo():
    class Erro(Exception):
        pass

    pedidos = []

    def conferir(**kwargs):
        pedidos.append(kwargs)
        if kwargs["samplerate"] != 48000:
            raise Erro("Invalid sample rate")

    fonte = object.__new__(modulo.FonteSounddevice)
    sd = type("Sd", (), {"PortAudioError": Erro, "check_input_settings": staticmethod(conferir)})
    fonte.diagnostico = type("Diagnostico", (), {"sd": sd})
    assert [fonte.aceita(entrada(7), taxa) for taxa in (16000, 48000)] == [False, True]
    assert pedidos[0] == {"device": 7, "channels": 2, "dtype": "int16", "samplerate": 16000}
