"""Checks the reproducible perturbation without microphone or network."""

import importlib.util
import wave
from pathlib import Path
from types import SimpleNamespace

import pytest

np = pytest.importorskip("numpy")
pytest.importorskip("faster_whisper")

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "jev-audio-whisper.py"
spec = importlib.util.spec_from_file_location("jev_audio_whisper", SCRIPT)
audio_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(audio_module)


def test_noise_is_reproducible_with_measured_level(tmp_path):
    source = tmp_path / "clean.wav"
    first = tmp_path / "first.wav"
    second = tmp_path / "second.wav"
    time = np.arange(16000) / 16000.0
    samples = (np.sin(2 * np.pi * 440 * time) * 10000).astype("<i2")
    with wave.open(str(source), "wb") as audio:
        audio.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        audio.writeframes(samples.tobytes())

    audio_module.add_noise(source, first, 17)
    audio_module.add_noise(source, second, 17)
    assert first.read_bytes() == second.read_bytes()
    with wave.open(str(first), "rb") as audio:
        noisy = np.frombuffer(audio.readframes(audio.getnframes()), dtype="<i2").astype(float)
    clean = samples.astype(float)
    ratio = np.sqrt(np.mean(clean**2)) / np.sqrt(np.mean((noisy - clean) ** 2))
    assert 14.5 < 20 * np.log10(ratio) < 15.5


def test_transcription_reads_wav_without_mutating_file(tmp_path):
    source = tmp_path / "external.wav"
    with wave.open(str(source), "wb") as audio:
        audio.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        audio.writeframes(np.zeros(1600, dtype="<i2").tobytes())
    before = source.read_bytes()

    class Model:
        def transcribe(self, waveform, **options):
            assert waveform.shape == (1600,)
            assert options["language"] == "pt"
            return iter([SimpleNamespace(text=" canal 8 ")]), None

    text, elapsed = audio_module.transcribe_file(Model(), source)
    assert text == "canal 8"
    assert elapsed >= 0
    assert source.read_bytes() == before


def test_rejects_unsupported_wav_without_calling_model(tmp_path):
    source = tmp_path / "stereo.wav"
    with wave.open(str(source), "wb") as audio:
        audio.setparams((2, 2, 16000, 0, "NONE", "not compressed"))
        audio.writeframes(bytes(64))
    with pytest.raises(ValueError, match="WAV"):
        audio_module.transcribe_file(None, source)


def test_rejects_truncated_wav_without_calling_model(tmp_path):
    source = tmp_path / "truncated.wav"
    with wave.open(str(source), "wb") as audio:
        audio.setparams((1, 2, 16000, 0, "NONE", "not compressed"))
        audio.writeframes(bytes(3200))
    source.write_bytes(source.read_bytes()[:-100])
    with pytest.raises(ValueError, match="incompleto"):
        audio_module.transcribe_file(None, source)
