"""Worker persistente Parakeet. Protocolo: u32 LE do WAV, bytes; JSON newline na saída."""

import io
import json
import math
import struct
import sys
import wave
from pathlib import Path

LIMITE_BYTES = 3 * 1024 * 1024
PERFIS_AUDIO = ("original", "ganho", "ganho-compressao", "adaptativo")
GANHO_FIXO = 10 ** (6 / 20)
LIMIAR_COMPRESSAO = 10 ** (-18 / 20)
PICO_MAXIMO = 10 ** (-1 / 20)
# Valores iniciais do perfil adaptativo, a confirmar com WAVs reais (ver contrato do adapter).
CORTE_PASSA_ALTA_HZ = 80
RMS_ALVO_DBFS = -20
PISO_RUIDO_DBFS = -70
FAIXA_FALA_DB = 25
FOLGA_ESTALO_DB = 6
GANHO_MINIMO_DB = -6
GANHO_MAXIMO_DB = 36
QUADRO_NIVEL_S = 0.020
ARQUIVOS_MODELO = (
    "encoder-model.int8.onnx",
    "decoder_joint-model.int8.onnx",
    "nemo128.onnx",
    "vocab.txt",
    "config.json",
)


def falha(motivo):
    return {"estado": "falha", "motivo": motivo}


def abrir_audio(dados):
    if not dados or len(dados) > LIMITE_BYTES:
        raise ValueError("audio_invalido")
    with wave.open(io.BytesIO(dados), "rb") as wav:
        quadros = wav.getnframes()
        taxa = wav.getframerate()
        if (
            wav.getnchannels() != 1
            or wav.getsampwidth() != 2
            or taxa not in (16_000, 44_100, 48_000)
            or not 0 < quadros <= 30 * taxa
        ):
            raise ValueError("audio_invalido")
        frames = wav.readframes(quadros)
        if len(frames) != 2 * quadros:
            raise ValueError("audio_invalido")
    if all(byte == 0 for byte in frames):
        return taxa, None
    return taxa, frames


def criar_modelo(modelo, pasta):
    opcoes = importar_opcoes_runtime()
    modelo_obj = modelo.load_model(
        "nemo-conformer-tdt",
        path=str(pasta),
        quantization="int8",
        sess_options=opcoes,
        providers=["CPUExecutionProvider"],
    )
    return modelo_obj


def importar_opcoes_runtime():
    import onnxruntime

    opcoes = onnxruntime.SessionOptions()
    opcoes.intra_op_num_threads = 4
    opcoes.inter_op_num_threads = 1
    return opcoes


def carregar(pasta):
    caminho = Path(pasta)
    if not caminho.is_dir() or any(not (caminho / nome).is_file() for nome in ARQUIVOS_MODELO):
        return None, falha("modelo_ausente")
    try:
        import onnx_asr
    except (ImportError, OSError):
        return None, falha("motor_indisponivel")
    try:
        return criar_modelo(onnx_asr, caminho), None
    except Exception:  # noqa: BLE001
        # O ONNX Runtime também emite exceções nativas sem base RuntimeError.
        return None, falha("modelo_invalido")


def passa_alta(amostras, taxa):
    """Biquad Butterworth de 2ª ordem, com estado inicial nulo."""
    import numpy as np

    w0 = 2 * math.pi * CORTE_PASSA_ALTA_HZ / taxa
    cosseno = math.cos(w0)
    alfa = math.sin(w0) / math.sqrt(2)
    b0 = (1 + cosseno) / 2 / (1 + alfa)
    b1 = -2 * b0
    a1 = -2 * cosseno / (1 + alfa)
    a2 = (1 - alfa) / (1 + alfa)
    estado1 = estado2 = 0.0
    saida = []
    for valor in amostras.tolist():
        filtrado = b0 * valor + estado1
        estado1 = b1 * valor - a1 * filtrado + estado2
        estado2 = b0 * valor - a2 * filtrado
        saida.append(filtrado)
    return np.array(saida, dtype=np.float64)


def ganho_adaptativo(amostras, taxa):
    """Ganho linear até o alvo, medido só nos quadros de fala; um estalo isolado pesa pouco."""
    import numpy as np

    quadro = round(QUADRO_NIVEL_S * taxa)
    medidas = []
    for inicio in range(0, len(amostras), quadro):
        trecho = amostras[inicio:inicio + quadro]
        medidas.append((float(np.dot(trecho, trecho)), len(trecho)))
    niveis = sorted(soma / tamanho for soma, tamanho in medidas)
    # O nível superado por 10% dos quadros representa a fala forte, e não o quadro de um estalo.
    forte = niveis[int(len(niveis) * 0.9)]
    piso = max(10 ** (PISO_RUIDO_DBFS / 10), forte * 10 ** (-FAIXA_FALA_DB / 10))
    teto = forte * 10 ** (FOLGA_ESTALO_DB / 10)
    fala = [(soma, tamanho) for soma, tamanho in medidas if soma / tamanho > piso]
    energia = sum(min(soma, teto * tamanho) for soma, tamanho in fala)
    contagem = sum(tamanho for _, tamanho in fala)
    if not contagem:
        return 1.0
    ganho_db = RMS_ALVO_DBFS - 10 * math.log10(energia / contagem)
    return 10 ** (min(max(ganho_db, GANHO_MINIMO_DB), GANHO_MAXIMO_DB) / 20)


def condicionar_adaptativo(amostras, taxa):
    import numpy as np

    saida = passa_alta(amostras, taxa)
    saida *= ganho_adaptativo(saida, taxa)
    pico = float(np.max(np.abs(saida)))
    if pico > PICO_MAXIMO:
        saida *= PICO_MAXIMO / pico
    return saida.astype(np.float32)


def aplicar_perfil(amostras, taxa, perfil):
    if perfil == "original":
        return amostras
    if perfil == "adaptativo":
        return condicionar_adaptativo(amostras, taxa)
    saida = amostras.copy()
    comprimir = perfil == "ganho-compressao"
    ataque = math.exp(-1 / (0.010 * taxa))
    soltura = math.exp(-1 / (0.100 * taxa))
    nivel = 1.0
    pico = 0.0
    for indice, valor in enumerate(amostras):
        ampliado = float(valor) * GANHO_FIXO
        if comprimir:
            pico_relativo = abs(ampliado) / LIMIAR_COMPRESSAO
            alvo = pico_relativo ** -0.5 if pico_relativo > 1 else 1.0
            coeficiente = ataque if alvo < nivel else soltura
            nivel = alvo + coeficiente * (nivel - alvo)
        saida[indice] = ampliado * nivel
        pico = max(pico, abs(float(saida[indice])))
    if pico > PICO_MAXIMO:
        reducao = PICO_MAXIMO / pico
        for indice, valor in enumerate(saida):
            saida[indice] = float(valor) * reducao
    return saida


def transcrever(modelo, dados, perfil="original"):
    try:
        taxa, frames = abrir_audio(dados)
    except (ValueError, wave.Error, EOFError, struct.error):
        return falha("audio_invalido")
    if frames is None:
        return {"estado": "sem_fala"}
    try:
        import numpy as np

        amostras = np.frombuffer(frames, dtype="<i2").astype(np.float32) / 32768.0
        reconhecido = modelo.recognize(aplicar_perfil(amostras, taxa, perfil), sample_rate=taxa)
        if not isinstance(reconhecido, str):
            return falha("falha_execucao")
        texto = reconhecido.strip()
    except Exception:  # noqa: BLE001
        # O protocolo do worker expõe apenas o motivo neutro da falha.
        return falha("falha_execucao")
    return {"estado": "transcrito", "texto": texto} if texto else {"estado": "sem_fala"}


def publicar(resultado):
    linha = json.dumps(resultado, ensure_ascii=False, separators=(",", ":")) + "\n"
    sys.stdout.buffer.write(linha.encode("utf-8"))
    sys.stdout.buffer.flush()


def ler_exato(quantidade):
    partes = bytearray()
    while len(partes) < quantidade:
        trecho = sys.stdin.buffer.read(quantidade - len(partes))
        if not trecho:
            return None
        partes.extend(trecho)
    return bytes(partes)


def executar(pasta, perfil="original"):
    if perfil not in PERFIS_AUDIO:
        publicar(falha("perfil_audio_invalido"))
        return 1
    modelo, erro = carregar(pasta)
    if erro:
        publicar(erro)
        return 1
    publicar({"estado": "pronto"})
    while True:
        cabecalho = ler_exato(4)
        if cabecalho is None:
            return 0
        tamanho = struct.unpack("<I", cabecalho)[0]
        if tamanho == 0 or tamanho > LIMITE_BYTES:
            publicar(falha("audio_invalido"))
            return 1
        dados = ler_exato(tamanho)
        if dados is None:
            return 1
        publicar(transcrever(modelo, dados, perfil))


if __name__ == "__main__":
    raise SystemExit(executar(*sys.argv[1:]))
