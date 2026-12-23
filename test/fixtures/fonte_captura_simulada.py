"""Processo de captura real com fonte simulada, para os cenários do backend Node."""

import importlib.util
import os
import sys
import time
from array import array
from pathlib import Path

sys.dont_write_bytecode = True
ARQUIVO = Path(__file__).resolve().parents[2] / "scripts" / "captura-continua.py"
spec = importlib.util.spec_from_file_location("captura_continua", ARQUIVO)
modulo = importlib.util.module_from_spec(spec)
spec.loader.exec_module(modulo)

CENARIO = os.environ.get("CENARIO_CAPTURA", "normal")


class Fluxo:
    def __init__(self, canais, taxa):
        self.canais = canais
        self.samplerate = taxa
        self.lidos = 0

    def start(self):
        pass

    def close(self):
        pass

    def read(self, quadros):
        self.lidos += 1
        if CENARIO == "sem_retorno":
            time.sleep(60)
        time.sleep(0.005)
        if self.lidos == 2:
            if CENARIO == "saida":
                os._exit(3)
            if CENARIO == "truncado":
                sys.stdout.buffer.write(b"B\x15\x00\x00\x00\x02")
                sys.stdout.buffer.flush()
                os._exit(0)
            if CENARIO == "leitura_falha":
                raise OSError("diagnóstico bruto do driver")
        # Cada amostra é via * 100 + quadro, para conferir a separação.
        amostras = array("h", (
            (via + 1) * 100 + quadro for quadro in range(quadros) for via in range(self.canais)
        )).tobytes()
        if self.lidos == 2 and CENARIO == "curto":
            amostras = amostras[:-2]
        return amostras, self.lidos == 2 and CENARIO == "perda"


class Fonte:
    def listar(self):
        return [{"indice": 0, "nome": "USB simulada", "api": "Simulada", "canais": 4}]

    def abrir(self, *, canais_abertos, taxa, **_):
        if CENARIO == "abertura_lenta":
            time.sleep(60)
        return Fluxo(canais_abertos, taxa)


sys.exit(modulo.main(criar_fonte=Fonte))
