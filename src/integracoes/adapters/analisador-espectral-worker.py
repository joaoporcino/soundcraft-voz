"""Worker de análise espectral de um WAV local. Um pedido JSON na entrada, um JSON na saída.

Contrato: docs/especificacoes/integracoes/analisador-espectral.md
"""

import json
import math
import os
import stat
import sys
import wave

TAXAS_HZ = (44_100, 48_000)
CANAIS_MAXIMOS = 32
DURACAO_MAXIMA_S = 120
DURACAO_MINIMA_S = {"espectro": 1.0, "quadros": 1.5}
LIMITE_PEDIDO = 16 * 1024
QUADROS_POR_LEITURA = 65_536
JANELA = 16_384
PASSO_ESPECTRO = JANELA // 2
NIVEL_ATIVO_DBFS = -60
PISO_DBFS = -120
BANDAS_POR_OITAVA = 6
GRADE_ESPECTRO = range(-28, 25)  # 1000 * 2^(i/6): 39,4 Hz a 16 kHz
POSICOES_POR_OITAVA = 12
GRADE_QUADROS = range(-48, 49)  # 1000 * 2^(i/12): 62,5 Hz a 16 kHz
PASSOS_POR_SEGUNDO = 10


class Recusa(Exception):
    def __init__(self, motivo):
        super().__init__(motivo)
        self.motivo = motivo


def falha(motivo):
    return {"estado": "falha", "motivo": motivo}


def conferir_pedido(pedido):
    if not isinstance(pedido, dict) or set(pedido) != {"modo", "arquivo", "taxaHz", "canal", "duracaoS"}:
        raise Recusa("falha_execucao")
    modo, arquivo, taxa = pedido["modo"], pedido["arquivo"], pedido["taxaHz"]
    canal, duracao = pedido["canal"], pedido["duracaoS"]
    if (
        modo not in DURACAO_MINIMA_S
        or not isinstance(arquivo, str)
        or not os.path.isabs(arquivo)
        or arquivo.replace("\\", "/").startswith("//")
        or taxa not in TAXAS_HZ
        or type(canal) is not int
        or not 1 <= canal <= CANAIS_MAXIMOS
        or type(duracao) not in (int, float)
        or not DURACAO_MINIMA_S[modo] <= duracao <= DURACAO_MAXIMA_S
    ):
        raise Recusa("falha_execucao")


def ler_canal(np, arquivo, taxa, canal, duracao):
    """Amostras do canal em [-1, 1) para a duração pedida, ou None se o arquivo for curto."""
    try:
        # Um dispositivo ou pipe bloquearia a leitura.
        if not stat.S_ISREG(os.stat(arquivo).st_mode):
            raise Recusa("arquivo_inacessivel")
        origem = open(arquivo, "rb")  # noqa: SIM115
    except (OSError, ValueError):
        raise Recusa("arquivo_inacessivel") from None
    with origem:
        try:
            with wave.open(origem, "rb") as wav:
                canais = wav.getnchannels()
                if wav.getsampwidth() != 2 or wav.getframerate() != taxa or canal > canais:
                    raise Recusa("wav_invalido")
                pedidos = round(duracao * taxa)
                if wav.getnframes() < pedidos:
                    return None
                amostras = np.empty(pedidos, dtype=np.float64)
                lidos = 0
                while lidos < pedidos:
                    quantidade = min(QUADROS_POR_LEITURA, pedidos - lidos)
                    dados = wav.readframes(quantidade)
                    if len(dados) != 2 * canais * quantidade:
                        raise Recusa("wav_invalido")
                    amostras[lidos:lidos + quantidade] = np.frombuffer(dados, dtype="<i2")[canal - 1::canais]
                    lidos += quantidade
        except (wave.Error, EOFError, RuntimeError):
            raise Recusa("wav_invalido") from None
    amostras /= 32768.0
    return amostras


def grade(indices, por_oitava):
    return [1000 * 2 ** (i / por_oitava) for i in indices]


def pesos_das_bandas(np, frequencias, por_oitava, taxa):
    """Matriz banda x raia: fração de cada raia da FFT que cai dentro da banda."""
    largura = taxa / JANELA
    baixas = (np.arange(JANELA // 2 + 1) - 0.5) * largura
    meia = 2 ** (1 / (2 * por_oitava))
    pesos = [
        np.clip(np.minimum(baixas + largura, f * meia) - np.maximum(baixas, f / meia), 0, None) / largura
        for f in frequencias
    ]
    return np.array(pesos)


def potencia_por_raia(np, trecho, janela):
    """Potência RMS de cada raia; a soma das raias equivale ao valor quadrático médio do trecho."""
    potencia = np.abs(np.fft.rfft(trecho * janela)) ** 2 / (JANELA * np.sum(janela**2))
    potencia[1:-1] *= 2
    return potencia


def nivel_db(potencia):
    return 10 * math.log10(potencia) if potencia > 10 ** (PISO_DBFS / 10) else None


def ativo(np, amostras):
    return float(np.mean(amostras**2)) >= 10 ** (NIVEL_ATIVO_DBFS / 10)


def medir_espectro(np, amostras, taxa):
    frequencias = grade(GRADE_ESPECTRO, BANDAS_POR_OITAVA)
    pesos = pesos_das_bandas(np, frequencias, BANDAS_POR_OITAVA, taxa)
    janela = np.hanning(JANELA + 1)[:-1]
    blocos = [
        ativo(np, amostras[inicio:inicio + PASSO_ESPECTRO])
        for inicio in range(0, len(amostras) - PASSO_ESPECTRO + 1, PASSO_ESPECTRO)
    ]
    soma = np.zeros(JANELA // 2 + 1)
    segmentos = 0
    for i in range(len(blocos) - 1):
        if blocos[i] and blocos[i + 1]:
            inicio = i * PASSO_ESPECTRO
            soma += potencia_por_raia(np, amostras[inicio:inicio + JANELA], janela)
            segmentos += 1
    if not segmentos:
        return {"estado": "silencioso"}
    niveis = pesos @ (soma / segmentos)
    return {
        "estado": "medido",
        "medicao": {
            "resolucaoPorOitava": BANDAS_POR_OITAVA,
            "duracaoAtivaS": sum(blocos) * PASSO_ESPECTRO / taxa,
            "bandas": [
                {"frequenciaHz": f, "nivelDb": nivel_db(float(p))}
                for f, p in zip(frequencias, niveis, strict=True)
            ],
        },
    }


def medir_quadros(np, amostras, taxa):
    frequencias = grade(GRADE_QUADROS, POSICOES_POR_OITAVA)
    pesos = pesos_das_bandas(np, frequencias, POSICOES_POR_OITAVA, taxa)
    janela = np.hanning(JANELA + 1)[:-1]
    passo = taxa // PASSOS_POR_SEGUNDO
    quadros = []
    algum_ativo = False
    for inicio in range(0, len(amostras) - JANELA + 1, passo):
        trecho = amostras[inicio:inicio + JANELA]
        algum_ativo = algum_ativo or ativo(np, trecho)
        niveis = pesos @ potencia_por_raia(np, trecho, janela)
        quadros.append({
            "instanteS": (inicio + JANELA) / taxa,
            "niveisDb": [round(10 * math.log10(max(float(p), 10 ** (PISO_DBFS / 10))), 3) for p in niveis],
        })
    if not algum_ativo:
        return {"estado": "silencioso"}
    return {
        "estado": "medido",
        "resolucaoPorOitava": POSICOES_POR_OITAVA,
        "frequenciasHz": frequencias,
        "quadros": quadros,
    }


def medir(pedido):
    try:
        conferir_pedido(pedido)
        try:
            import numpy as np
        except (ImportError, OSError):
            return falha("motor_indisponivel")
        taxa = int(pedido["taxaHz"])
        amostras = ler_canal(np, pedido["arquivo"], taxa, pedido["canal"], pedido["duracaoS"])
        if amostras is None:
            return {"estado": "curto"}
        calcular = medir_espectro if pedido["modo"] == "espectro" else medir_quadros
        return calcular(np, amostras, taxa)
    except Recusa as recusa:
        return falha(recusa.motivo)
    except Exception:  # noqa: BLE001
        # O protocolo expõe apenas o motivo neutro da falha.
        return falha("falha_execucao")


def executar():
    try:
        dados = sys.stdin.buffer.read(LIMITE_PEDIDO + 1)
        if len(dados) > LIMITE_PEDIDO:
            raise ValueError("pedido_excessivo")
        resultado = medir(json.loads(dados.decode("utf-8")))
    except (OSError, ValueError, RecursionError):
        resultado = falha("falha_execucao")
    linha = json.dumps(resultado, separators=(",", ":"), allow_nan=False) + "\n"
    sys.stdout.buffer.write(linha.encode("utf-8"))
    sys.stdout.buffer.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(executar())
