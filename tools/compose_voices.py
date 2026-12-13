"""Render original Cantonese street calls with espeakng-loader 0.2.4 and ffmpeg.
Only the synthesized sound is shipped. No player text is sent to any service.
"""
import ctypes as ct
from pathlib import Path
import subprocess
import espeakng_loader
import numpy as np
from scipy.signal import butter, sosfilt

OUTPUT = Path(__file__).resolve().parents[1] / "dist/assets/music"


def render():
    lib = espeakng_loader.load_library()
    data = Path(espeakng_loader.get_data_path()).parent
    rate = lib.espeak_Initialize(2, 0, str(data).encode(), 0)
    if rate < 1 or lib.espeak_SetVoiceByName(b"yue") != 0:
        raise RuntimeError("Cantonese synthesizer unavailable")
    samples = []

    @ct.CFUNCTYPE(ct.c_int, ct.POINTER(ct.c_short), ct.c_int, ct.c_void_p)
    def capture(pointer, count, _events):
        if pointer and count:
            samples.append(ct.string_at(pointer, count * 2))
        return 0

    lib.espeak_SetSynthCallback(capture)

    def speak(words, pitch, speed):
        samples.clear()
        lib.espeak_SetParameter(1, speed, 0)
        lib.espeak_SetParameter(3, pitch, 0)
        data = words.encode()
        if lib.espeak_Synth(data, len(data)+1, 0, 1, 0, 1, None, None):
            raise RuntimeError(words)
        lib.espeak_Synchronize()
        audio = np.frombuffer(b"".join(samples), dtype="<i2").astype(float)
        return audio / np.max(np.abs(audio))

    for name, calls in (
        ("lockdown", [(0, "警告！區域已封鎖。請立即解除威脅。", 57, 190)]),
        ("tram", [(0, "下一站，銅鑼灣。", 62, 152)]),
        ("market", [(0, "新鮮出爐，菠蘿包呀。", 43, 169), (2.8, "唔該，兩串魚蛋。", 65, 185),
                    (1.5, "今日特價。", 50, 161)]),
        ("platform", [(0, "列車即將到達金鐘站。", 64, 148), (3.6, "請小心月台空隙。", 64, 155)])
    ):
        mix = np.zeros((rate*10, 2))
        end = 0
        for i, (at, line, pitch, speed) in enumerate(calls):
            a = speak(line, pitch, speed)
            a = sosfilt(butter(3, (220, 3700), "bandpass", fs=rate, output="sos"), a)
            for side in range(2):
                for repeat, delay in enumerate([0, .047, .121, .176, .29]):
                    start = round((at+delay+(.002 if side == i % 2 else 0))*rate)
                    level = [.98, .37, .23, .15, .09][repeat] * (.71 if side == i % 2 else 1)
                    mix[start:start+len(a), side] += a * level * (.48 if i == 2 else 1)
                    end = max(end, start+len(a))
        mix = mix[:end]
        pcm = np.rint(np.tanh(1.8*mix) * 29000).astype("<i2")
        print(name, round(len(pcm)/rate, 2), "seconds")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(rate), "-ac", "2",
                        "-i", "pipe:0", "-codec:a", "libmp3lame", "-b:a", "48k", "-map_metadata", "-1",
                        str(OUTPUT / (name+".mp3"))], input=pcm.tobytes(), check=True)
    lib.espeak_Terminate()


if __name__ == "__main__":
    render()
