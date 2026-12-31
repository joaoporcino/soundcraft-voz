"""Captura contínua por processo: enquadra blocos PCM na saída padrão para o backend Node.

O contrato está em docs/especificacoes/integracoes/capturador-audio.md. O acesso ao hardware fica
atrás de uma fonte injetável com `listar()` e `abrir(...)`; o sounddevice só é carregado pela fonte real.
"""

import argparse
import ctypes
import importlib.util
import json
import os
import queue
import struct
import sys
import threading
import time
from pathlib import Path

BYTES_POR_AMOSTRA = {"int16": 2, "float32": 4}
CANAL_MAXIMO = 64
TAXA_MIN_HZ = 8_000
TAXA_MAX_HZ = 192_000
TAXAS_ESCUTA = (16_000, 48_000, 44_100)
PRAZO_CONSULTA_S = 1.0
PRAZO_CONSULTAS_S = 8.0
FILA_BLOCOS = 50
APIS_PADRAO_WINDOWS = ("Windows WASAPI", "Windows DirectSound", "MME")


class Recusa(Exception):
    def __init__(self, motivo):
        super().__init__(motivo)
        self.motivo = motivo


class FonteSounddevice:
    """Fonte real: reusa a descoberta do diagnóstico USB."""

    def __init__(self):
        try:
            arquivo = Path(__file__).resolve().with_name("diagnostico-usb.py")
            spec = importlib.util.spec_from_file_location("diagnostico_usb", arquivo)
            self.diagnostico = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(self.diagnostico)
        except (ImportError, OSError) as erro:
            raise Recusa("backend_indisponivel") from erro

    def listar(self):
        return self.diagnostico.listar_entradas()["entradas"]

    def aceita(self, entrada, taxa):
        """Só consulta o formato ao driver, sem abrir fluxo."""
        sd = self.diagnostico.sd
        try:
            sd.check_input_settings(
                device=entrada["indice"], channels=entrada["canais"], dtype="int16", samplerate=taxa,
            )
        except (sd.PortAudioError, ValueError):
            return False
        return True

    def abrir(self, *, indice, asio_canais, canais_abertos, taxa, representacao, quadros, ao_receber, ao_terminar):
        sd = self.diagnostico.sd
        extras = None if asio_canais is None else sd.AsioSettings(channel_selectors=asio_canais)
        return sd.RawInputStream(
            device=indice, samplerate=taxa, blocksize=quadros, channels=canais_abertos,
            dtype=representacao, extra_settings=extras,
            callback=ao_receber, finished_callback=ao_terminar,
        )


def escrever(saida, tipo, conteudo):
    saida.write(tipo + struct.pack("<I", len(conteudo)) + conteudo)
    saida.flush()


def controle(saida, mensagem):
    escrever(saida, b"J", json.dumps(mensagem, ensure_ascii=False).encode("utf-8"))


def identificar(entrada):
    return f"{entrada['indice']}|{entrada['api']}|{entrada['nome']}"


def consultar_taxas(fonte, entrada, prazo):
    """Taxas aceitas, ou None quando o driver não responde no prazo ou a consulta falha."""
    resposta = []

    def consultar():
        try:
            # O driver ASIO do Windows carrega o dispositivo via COM na própria thread da consulta.
            com = None
            api = entrada.get("api")
            if sys.platform == "win32" and isinstance(api, str) and api.casefold() == "asio":
                com = ctypes.WinDLL("ole32")
                if com.CoInitializeEx(None, 2) not in (0, 1):  # COINIT_APARTMENTTHREADED
                    return
            try:
                resposta.append([taxa for taxa in TAXAS_ESCUTA if fonte.aceita(entrada, taxa)])
            finally:
                if com is not None:
                    com.CoUninitialize()
        except Exception:  # noqa: BLE001 - sem resposta, a capacidade fica desconhecida
            pass

    consulta = threading.Thread(target=consultar, daemon=True)
    consulta.start()
    consulta.join(prazo)
    return resposta[0] if resposta else None


def descrever(fonte):
    limite = time.monotonic() + PRAZO_CONSULTAS_S
    entradas = []
    for entrada in fonte.listar():
        prazo = min(PRAZO_CONSULTA_S, limite - time.monotonic())
        descrita = {
            "identificador": identificar(entrada), "nome": entrada["nome"], "api": entrada["api"],
            "canais": entrada["canais"], "taxas": consultar_taxas(fonte, entrada, prazo) if prazo > 0 else None,
        }
        if entrada.get("padrao_api") and entrada["api"] in APIS_PADRAO_WINDOWS:
            descrita["padrao"] = True
        entradas.append(descrita)
    return entradas


def inteiro_entre(valor, minimo, maximo):
    return type(valor) is int and minimo <= valor <= maximo


def conferir_pedido(texto):
    try:
        pedido = json.loads(texto)
        entrada, canais, formato = pedido["entrada"], pedido["canais"], pedido["formato"]
        taxa, representacao = formato["taxa"], formato["representacao"]
        quadros = formato["quadrosPorBloco"]
        valido = (
            isinstance(entrada, str) and isinstance(canais, list) and len(canais) > 0
            and all(inteiro_entre(via, 1, CANAL_MAXIMO) for via in canais)
            and len(set(canais)) == len(canais)
            and inteiro_entre(taxa, TAXA_MIN_HZ, TAXA_MAX_HZ)
            and representacao in BYTES_POR_AMOSTRA and inteiro_entre(quadros, 1, taxa)
        )
    except (ValueError, KeyError, TypeError):
        valido = False
    if not valido:
        raise Recusa("formato_invalido")
    return entrada, canais, taxa, representacao, quadros


def extrair_vias(dados, total, posicoes, largura):
    """Copia as posições pedidas de um bloco intercalado, somente para quadros inteiros."""
    quadro = total * largura
    quadros = len(dados) // quadro
    origem = bytes(dados)[: quadros * quadro]
    passo = len(posicoes) * largura
    destino = bytearray(quadros * passo)
    for ordem, posicao in enumerate(posicoes):
        for byte in range(largura):
            destino[ordem * largura + byte::passo] = origem[posicao * largura + byte::quadro]
    return bytes(destino)


def capturar(fonte, texto_pedido, comandos, saida):
    identificador, canais, taxa, representacao, quadros = conferir_pedido(texto_pedido)
    entrada = next((item for item in fonte.listar() if identificar(item) == identificador), None)
    if entrada is None:
        raise Recusa("dispositivo_ausente")
    if max(canais) > entrada["canais"]:
        raise Recusa("formato_invalido")

    asio = entrada["api"].casefold() == "asio"
    total = len(canais) if asio else entrada["canais"]
    posicoes = list(range(total)) if asio else [via - 1 for via in canais]
    largura = BYTES_POR_AMOSTRA[representacao]
    fila = queue.Queue(maxsize=FILA_BLOCOS)
    terminado = threading.Event()
    perdido = False

    def receber(dados, _quadros, _tempo, estado):
        # Thread de áudio: só copia, sem escrever nem esperar.
        nonlocal perdido
        perda = perdido or bool(estado.input_overflow)
        try:
            fila.put_nowait((bytes(dados), perda))
            perdido = False
        except queue.Full:
            perdido = True

    fluxo = fonte.abrir(
        indice=entrada["indice"], asio_canais=[via - 1 for via in canais] if asio else None,
        canais_abertos=total, taxa=taxa, representacao=representacao, quadros=quadros,
        ao_receber=receber, ao_terminar=terminado.set,
    )
    try:
        negociada = float(fluxo.samplerate)
        controle(saida, {"tipo": "aberta", "formato": {
            "taxa": int(negociada) if negociada.is_integer() else negociada,
            "representacao": representacao, "quadrosPorBloco": quadros, "canais": len(canais),
        }})
        if comandos.readline().strip() != b"iniciar":
            return

        encerrar = threading.Event()

        def vigiar():
            while comandos.readline():
                pass
            encerrar.set()

        fluxo.start()
        threading.Thread(target=vigiar, daemon=True).start()
        sequencia = 0
        while not encerrar.is_set():
            # Lido antes da fila: o que chegou antes do fim ainda é entregue.
            acabou = terminado.is_set()
            try:
                dados, perda = fila.get(timeout=0.05)
            except queue.Empty:
                if acabou and not encerrar.is_set():
                    raise Recusa("falha_dispositivo_audio") from None
                continue
            sequencia += 1
            cabecalho = struct.pack("<IB", sequencia, bool(perda))
            escrever(saida, b"B", cabecalho + extrair_vias(dados, total, posicoes, largura))
    finally:
        fluxo.close()


def main(argv=None, *, criar_fonte=FonteSounddevice, comandos=None, saida=None):
    parser = argparse.ArgumentParser(description="Captura contínua enquadrada para o backend Node.")
    operacao = parser.add_mutually_exclusive_group(required=True)
    operacao.add_argument("--listar", action="store_true")
    operacao.add_argument("--abrir", metavar="JSON")
    args = parser.parse_args(argv)
    saida = saida or sys.stdout.buffer
    # Sem buffer: a thread de vigia não pode reter a trava de sys.stdin no encerramento.
    comandos = comandos or open(0, "rb", buffering=0, closefd=False)
    try:
        fonte = criar_fonte()
        if args.listar:
            controle(saida, {"tipo": "entradas", "entradas": descrever(fonte)})
        else:
            capturar(fonte, args.abrir, comandos, saida)
    except BrokenPipeError:
        return 1
    except Exception as erro:  # noqa: BLE001 - o texto do driver não sai do processo
        controle(saida, {"tipo": "falha", "motivo": getattr(erro, "motivo", "falha_dispositivo_audio")})
        return 1
    return 0


if __name__ == "__main__":
    codigo = main()
    # Consulta presa no driver: sair sem esperar o encerramento da biblioteca.
    if "--listar" in sys.argv and threading.active_count() > 1:
        os._exit(codigo)
    sys.exit(codigo)
