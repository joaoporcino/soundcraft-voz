"""Gera fala sintética Windows e transcreve WAVs sem microfone ou mesa."""

import json
import os
import subprocess
import sys
import tempfile
import time
import wave
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel

PS_SYNTHESIS = r"""
$ErrorActionPreference = 'Stop'
[Console]::InputEncoding = [System.Text.Encoding]::UTF8
Add-Type -AssemblyName System.Speech
$items = [Console]::In.ReadToEnd() | ConvertFrom-Json
$s = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
  $bits = [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen
  $channel = [System.Speech.AudioFormat.AudioChannel]::Mono
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(16000, $bits, $channel)
  foreach ($item in $items) {
    try { $s.SelectVoice($item.voice) }
    catch { throw "Voz sintética indisponível: $($item.voice)" }
    $s.Rate = [int]$item.rate
    $s.SetOutputToWaveFile($item.path, $format)
    $s.Speak($item.text)
    $s.SetOutputToNull()
  }
} finally { $s.Dispose() }
"""


def add_noise(source, target, seed):
    with wave.open(str(source), "rb") as audio:
        params = audio.getparams()
        if params.nchannels != 1 or params.sampwidth != 2 or params.framerate != 16000:
            raise ValueError("Formato WAV inesperado")
        samples = np.frombuffer(audio.readframes(params.nframes), dtype="<i2").astype(np.float64)
    rms = float(np.sqrt(np.mean(samples * samples)))
    if not np.isfinite(rms) or rms <= 0:
        raise ValueError("Áudio sintético sem sinal.")
    rng = np.random.default_rng(seed)
    noisy = np.clip(
        samples + rng.normal(0, rms / (10 ** (15 / 20)), len(samples)), -32768, 32767
    ).astype("<i2")
    with wave.open(str(target), "wb") as audio:
        audio.setparams(params)
        audio.writeframes(noisy.tobytes())


def transcribe_file(model, sample):
    with wave.open(str(sample), "rb") as audio:
        if (
            audio.getnchannels() != 1
            or audio.getsampwidth() != 2
            or audio.getframerate() != 16000
            or audio.getcomptype() != "NONE"
            or not 0 < audio.getnframes() <= 15 * 16000
        ):
            raise ValueError("WAV deve ter até 15 s, 16 kHz, PCM 16 bits e um canal.")
        frame_count = audio.getnframes()
        frames = audio.readframes(frame_count)
        if len(frames) != frame_count * 2:
            raise ValueError("Arquivo WAV incompleto.")
        waveform = np.frombuffer(frames, dtype="<i2")
    waveform = waveform.astype(np.float32) / 32768.0
    started = time.perf_counter()
    segments, _ = model.transcribe(waveform, language="pt", beam_size=5, vad_filter=True)
    text = " ".join(segment.text.strip() for segment in segments if segment.text.strip())
    return text, round((time.perf_counter() - started) * 1000)


def main():
    payload = json.load(sys.stdin)
    model_name = payload["model"]
    jobs = payload["jobs"]
    external = payload.get("mode") == "files"
    if not external and sys.platform != "win32":
        raise RuntimeError("A geração de áudio desta bateria exige Windows e System.Speech.")
    started = time.perf_counter()
    model = WhisperModel(model_name, device="cpu", compute_type="int8", local_files_only=True)
    init_ms = round((time.perf_counter() - started) * 1000)
    print("Whisper carregado.", file=sys.stderr, flush=True)
    if external:
        results = []
        for index, job in enumerate(jobs):
            print(f"Transcrevendo {index + 1}/{len(jobs)}...", file=sys.stderr, flush=True)
            text, elapsed = transcribe_file(model, job["path"])
            results.append(
                dict(
                    id=job["id"],
                    voice=job["voice"],
                    rate=None,
                    condition="arquivo",
                    transcript=text,
                    whisperMs=elapsed,
                )
            )
        print(json.dumps(dict(model=model_name, initMs=init_ms, results=results)))
        return
    print("Gerando vozes sintéticas...", file=sys.stderr, flush=True)
    with tempfile.TemporaryDirectory(prefix="soundcraft-jevaudio-") as directory:
        root = Path(directory)
        synth = [
            dict(
                text=job["text"], voice=job["voice"], rate=job["rate"], path=str(root / f"{i}.wav")
            )
            for i, job in enumerate(jobs)
        ]
        child_env = os.environ.copy()
        child_env.pop("TYPESAFE_API_KEY", None)
        try:
            subprocess.run(
                ["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", PS_SYNTHESIS],
                input=json.dumps(synth, ensure_ascii=False).encode("utf-8"),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.PIPE,
                check=True,
                timeout=120,
                env=child_env,
            )
        except subprocess.CalledProcessError as exc:
            print(exc.stderr.decode("utf-8", errors="replace")[:1000], file=sys.stderr)
            raise
        results = []
        for index, job in enumerate(jobs):
            clean = root / f"{index}.wav"
            for condition in ("limpo", "ruido"):
                print(
                    f"Transcrevendo {len(results) + 1}/{len(jobs) * 2}...",
                    file=sys.stderr,
                    flush=True,
                )
                sample = clean if condition == "limpo" else root / f"{index}-noise.wav"
                if condition == "ruido":
                    add_noise(clean, sample, 20261120 + index)
                text, elapsed = transcribe_file(model, sample)
                results.append(
                    dict(
                        id=job["id"],
                        voice=job["voice"],
                        rate=job["rate"],
                        condition=condition,
                        spoken=job["text"],
                        transcript=text,
                        whisperMs=elapsed,
                    )
                )
    print(json.dumps(dict(model=model_name, initMs=init_ms, results=results), ensure_ascii=True))


if __name__ == "__main__":
    try:
        main()
    except (
        KeyError,
        ValueError,
        OSError,
        RuntimeError,
        wave.Error,
        subprocess.SubprocessError,
    ) as exc:
        print(f"Falha na bateria de áudio: {type(exc).__name__}: {exc}", file=sys.stderr)
        sys.exit(1)
