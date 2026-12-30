"""Render web audio, waveform and spectrogram from archived inspection WAVs."""
import csv
import wave
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.signal import resample_poly


def render(source, base, bat):
    with wave.open(str(source)) as wav:
        assert wav.getsampwidth() == 2 and wav.getnchannels() == 1
        rate = wav.getframerate()
        audio = np.frombuffer(wav.readframes(wav.getnframes()), '<i2').astype(float)
    duration = len(audio) / rate
    if not bat:
        audio = resample_poly(audio, 24000, rate)
        rate = 24000
    audio -= audio.mean()
    audio /= max(abs(audio).max(), 1)
    with wave.open(str(base.with_suffix('.wav')), 'wb') as wav:
        wav.setparams((1, 2, rate // 10 if bat else rate, 0, 'NONE', ''))
        wav.writeframes((audio * 28000).astype('<i2').tobytes())

    # Compute in original time, before slowing ultrasonic playback.
    width = 1280
    size = 1024 if bat else 512
    padded = np.pad(audio, size // 2)
    frames = np.lib.stride_tricks.sliding_window_view(padded, size)
    spectrum = abs(np.fft.rfft(frames[np.linspace(0, len(audio)-1, width, dtype=int)]
                               * np.hanning(size), axis=1))
    top = 144000 if bat else 12000
    db = 20 * np.log10(spectrum[:, :round(top * size / rate)] + 1e-9)
    level = np.clip((db - np.percentile(db, 99.98) + 62) / 62, 0, 1)
    colours = np.array([[11,29,35],[25,56,76],[31,119,125],[100,191,157],
                        [242,216,109],[255,253,225]])
    pixels = np.stack([np.interp(level.T[::-1], np.linspace(0,1,len(c)), c)
                       for c in colours.T], axis=-1)
    plot = Image.new('RGB', (width, 480), (11,29,35))
    plot.paste(Image.fromarray(pixels.astype('uint8')).resize((width,360)), (0,120))
    envelope = np.array_split(audio, width)
    wave_pixels = np.asarray(plot).copy()
    for x, block in enumerate(envelope):
        wave_pixels[59-round(56*block.max()):60-round(56*block.min()), x] = (154,225,187)
    Image.fromarray(wave_pixels).save(base.with_suffix('.webp'), quality=85)
    return round(duration, 3)


def clips(site, destination, names):
    destination.mkdir(exist_ok=True)
    inspection = site / 'inspection'
    files = {file.stem.split('_')[-1]: file for file in inspection.rglob('*.wav')
             if '_slow_' not in file.name}
    result = {}
    with (inspection / 'inspection_manifest.csv').open(newline='') as manifest:
        for row in csv.DictReader(manifest):
            key = (row['analysis_backend'], row['scientific_name'])
            if row['rank'] != '1' or key not in names:
                continue
            identifier = row['detection_id']
            if identifier not in files:
                print('Missing inspection clip:', names[key])
                continue
            duration = render(files[identifier], destination / identifier, key[0] == 'batdetect2')
            result[names[key]] = dict(id=identifier, seconds=duration,
                score=float(row['confidence']), date=row['detection_timestamp'][:10],
                batRecorder='bat' in row['detection_targets'])
    return result
