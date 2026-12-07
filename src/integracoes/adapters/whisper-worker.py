import io
import json
import sys
import wave
from pathlib import Path

LIMITE_BYTES = 3 * 1024 * 1024
ARQUIVOS_MODELO = ("config.json", "model.bin", "tokenizer.json", "vocabulary.txt")


def abrir_audio(dados):
    if not dados or len(dados) > LIMITE_BYTES:
        raise ValueError("audio_invalido")
    audio = io.BytesIO(dados)
    with wave.open(audio, "rb") as wav:
        quadros = wav.getnframes()
        taxa = wav.getframerate()
        if (
            wav.getnchannels() != 1
            or wav.getsampwidth() != 2
            or taxa not in (16000, 48000)
            or not 0 < quadros <= 30 * taxa
            or len(wav.readframes(quadros)) != 2 * quadros
        ):
            raise ValueError("audio_invalido")
    audio.seek(0)
    return audio


def falha(motivo):
    return {"estado": "falha", "motivo": motivo}


def transcrever(dados, pasta):
    try:
        audio = abrir_audio(dados)
    except (ValueError, wave.Error, EOFError):
        return falha("audio_invalido")

    if any(not (pasta / nome).is_file() for nome in ARQUIVOS_MODELO):
        return falha("modelo_ausente")
    try:
        from faster_whisper import WhisperModel
    except (ImportError, OSError):
        return falha("motor_indisponivel")
    try:
        modelo = WhisperModel(
            str(pasta), device="cpu", compute_type="int8", local_files_only=True
        )
    except (ValueError, RuntimeError, OSError):
        return falha("modelo_invalido")

    try:
        segmentos, _ = modelo.transcribe(
            audio, language="pt", beam_size=1, vad_filter=True, condition_on_previous_text=False
        )
        texto = " ".join(segmento.text.strip() for segmento in segmentos).strip()
    except (ValueError, RuntimeError, OSError):
        return falha("falha_execucao")
    return {"estado": "transcrito", "texto": texto} if texto else {"estado": "sem_fala"}


if __name__ == "__main__":
    resultado = transcrever(sys.stdin.buffer.read(LIMITE_BYTES + 1), Path(sys.argv[1]))
    print(json.dumps(resultado))
