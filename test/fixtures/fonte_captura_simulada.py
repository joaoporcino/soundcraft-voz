"""Processo de captura real com fonte simulada, para os cenários do backend Node."""

import importlib.util
import os
import sys
import threading
import time
from array import array
from pathlib import Path

sys.dont_write_bytecode = True
ARQUIVO = Path(__file__).resolve().parents[2] / "scripts" / "captura-continua.py"
spec = importlib.util.spec_from_file_location("captura_continua", ARQUIVO)
modulo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modulo)

CENARIO = os.environ.get("CENARIO_CAPTURA", "normal")


class Estado:
    def __init__(self, estouro):
        self.input_overflow = estouro


class Fluxo:
    """Chama o callback numa thread, como o driver, mais depressa que o tempo real."""

    def __init__(self, canais, taxa, quadros, ao_receber, ao_terminar):
        self.canais = canais
        self.samplerate = taxa
        self.quadros = quadros
        self.ao_receber = ao_receber
        self.ao_terminar = ao_terminar
        self.parar = threading.Event()

    def start(self):
        threading.Thread(target=self.entregar, daemon=True).start()

    def close(self):
        self.parar.set()

    def entregar(self):
        # Cada amostra é via * 100 + quadro, para conferir a separação.
        amostras = array("h", (
            (via + 1) * 100 + quadro for quadro in range(self.quadros) for via in range(self.canais)
        )).tobytes()
        lidos = 0
        while not self.parar.is_set():
            lidos += 1
            if CENARIO == "sem_retorno":
                time.sleep(60)
            time.sleep(0.005)
            if lidos == 2:
                if CENARIO == "saida":
                    os._exit(3)
                if CENARIO == "truncado":
                    sys.stdout.buffer.write(b"B\x15\x00\x00\x00\x02")
                    sys.stdout.buffer.flush()
                    os._exit(0)
                if CENARIO == "leitura_falha":
                    self.ao_terminar()
                    return
            dados = amostras[:-2] if lidos == 2 and CENARIO == "curto" else amostras
            self.ao_receber(dados, self.quadros, None, Estado(lidos == 2 and CENARIO == "perda"))


class Fonte:
    def listar(self):
        return [{
            "indice": 0, "nome": os.environ.get("NOME_SIMULADO", "USB simulada"),
            "api": os.environ.get("API_SIMULADA", "Simulada"), "canais": 4,
        }]

    def abrir(self, *, canais_abertos, taxa, quadros, ao_receber, ao_terminar, **_):
        if CENARIO == "abertura_lenta":
            time.sleep(60)
        return Fluxo(canais_abertos, taxa, quadros, ao_receber, ao_terminar)


sys.exit(modulo.main(criar_fonte=Fonte))
