"""Render the original eight-bar loops for the twelve missions and academy. Requires NumPy, SciPy and ffmpeg."""
from dataclasses import dataclass
from pathlib import Path
import subprocess

import numpy as np
from scipy.signal import butter, sosfilt

RATE = 32000
OUTPUT = Path(__file__).resolve().parents[1] / "dist/assets/music"
TAU = 2 * np.pi
# Root, third, fifth, seventh and ninth. Melody indices refer to the current voicing.
MIN = (0, 3, 7, 10, 14)
MAJ = (0, 4, 7, 11, 14)
SUS = (0, 5, 7, 10, 14)


@dataclass
class Score:
    name: str
    bpm: int
    root: int
    chords: tuple
    melody: tuple  # (offset in beats across a two-bar phrase, chord tone, octave)
    bass: tuple    # (offset in beats within the bar, interval, duration in beats)
    drums: tuple   # kick, snare and hi-hat positions
    timbre: float  # FM index of the upper plucked voice
    decay: float
    pad: float
    echo: float


SCORES = (
    Score("academy", 84, 41, ((0, MAJ), (5, MAJ), (2, MIN), (-5, SUS)),
          ((0, 2, 0), (.75, 4, 0), (2, 1, 0), (4.5, 2, 0), (5, 4, 0), (6.5, 0, 1)),
          ((0, 0, 1.6), (2.5, 7, .82)),
          ((0,), (2,), (.75, 2.75)), .65, .76, 1.12, .48),
    Score("warehouse", 96, 38, ((0, MIN), (-4, MAJ), (-2, SUS), (-5, MIN)),
          ((.5, 2, 0), (1.25, 3, 0), (2.75, 1, 0), (4.5, 2, 0), (5.25, 4, 0), (7, 3, 0)),
          ((0, 0, .76), (1.5, 0, .33), (2.75, 7, .54)),
          ((0, 2.75), (2,), (.5, 1.5, 2.5, 3.5)), 1.35, .43, .8, .75),
    Score("pump", 88, 40, ((0, MIN), (5, SUS), (-2, MAJ), (-5, MIN)),
          ((0, 1, 0), (1.5, 4, 0), (2.25, 3, 0), (4.75, 2, 0), (6, 1, 0), (7.5, 2, 0)),
          ((0, 0, 1.36), (2.5, 7, .52), (3.5, 0, .30)),
          ((0, 2.5), (1.75, 3.75), (.75, 1.5, 2.75, 3.5)), 2.1, .68, .98, .75),
    Score("reactor", 116, 42, ((0, MIN), (-2, SUS), (-7, MIN), (-4, MAJ)),
          ((0, 0, 0), (.75, 2, 0), (1.5, 1, 0), (3, 3, 0), (4, 0, 0), (4.75, 2, 0), (5.5, 4, 0), (7.25, 1, 0)),
          ((0, 0, .34), (.75, 0, .27), (1.5, 12, .32), (2, 0, .4), (3.25, 7, .34)),
          ((0, 1.5, 2.75), (1, 3), (0, .5, 1.5, 2, 2.5, 3.5, 3.75)), 1.75, .27, .47, .5),
    Score("relay", 106, 43, ((0, MIN), (-5, MIN), (-4, MAJ), (-2, SUS)),
          ((.25, 2, 0), (.75, 2, 0), (2, 4, 0), (3.25, 3, 0), (4.25, 1, 0), (4.75, 1, 0), (6.5, 2, 0)),
          ((0, 0, .60), (1.25, 7, .32), (2.5, 0, .7)),
          ((0, 2.5), (2, 3.75), (.25, 1.25, 2.25, 3.25)), 1.05, .35, .62, .75),
    Score("dry-dock", 80, 36, ((0, MIN), (-2, SUS), (3, MAJ), (-5, MIN)),
          ((.75, 2, 0), (2.5, 1, 0), (4, 0, 0), (5.75, 3, 0), (7.25, 2, 0)),
          ((0, 0, 1.8), (2.75, 0, .42), (3.5, 7, .26)),
          ((0, .5, 2.75), (2,), (1.5, 3.5)), .72, .8, 1.08, .5),
    # Eight bars at 128 BPM span one 15-second telescope orbit.
    Score("observatory", 128, 38, ((0, MIN), (3, MAJ), (-2, MAJ), (5, SUS)),
          ((0, 2, 0), (.5, 4, 0), (1.5, 3, 0), (2.5, 1, 0), (4, 2, 0), (4.75, 3, 0), (6, 4, 0), (7, 2, 1)),
          ((0, 0, 1.45), (2, 7, .82)),
          ((0, 2.75), (2,), (.5, 1.5, 2.5, 3.5)), 2.65, .79, 1.0, .75),
    Score("victoria", 112, 38, ((0, MIN), (3, MAJ), (-5, MIN), (-2, SUS)),
          ((0, 2, 0), (.75, 4, 0), (1.5, 2, 0), (2.75, 0, 0), (4, 1, 0), (4.75, 2, 0), (6, 4, 0), (7.25, 3, 0)),
          ((0, 0, .79), (1.5, 7, .41), (2.5, 12, .52), (3.5, 7, .41)),
          ((0, 1.5, 2.5, 3.25), (1, 3), (0, .5, 1.5, 1.75, 2.5, 3.5)), 1.72, .46, 1.05, .75),
    Score("clock-court", 100, 38, ((0, MAJ), (-3, MIN), (5, MAJ), (-5, SUS)),
          ((0, 2, 0), (1, 1, 0), (1.5, 4, 0), (3, 2, 0), (4, 0, 1), (5.5, 4, 0), (6.75, 2, 0)),
          ((0, 0, 1.32), (2, 7, .74), (3.5, 12, .39)),
          ((0, 2.5), (1, 3), (.5, 1.75, 2.5, 3.5)), 2.03, .9, .92, .5),
    Score("mirror-pond", 86, 43, ((0, SUS), (-2, MAJ), (-7, MIN), (-5, MAJ)),
          ((.25, 0, 0), (1.75, 2, 0), (3, 3, 0), (4.75, 4, 0), (5.25, 2, 0), (7, 1, 0)),
          ((0, 0, 1.87), (2.75, 7, .85)),
          ((0, 2.75), (2,), (.5, 1.5, 3.5)), .56, 1.09, 1.2, .75),
    Score("sunflight", 120, 36, ((0, MAJ), (7, SUS), (5, MAJ), (2, MIN)),
          ((0, 0, 0), (.5, 1, 0), (1.25, 2, 0), (1.75, 4, 0), (3, 2, 0), (4.5, 3, 0), (6, 2, 0), (7.5, 1, 0)),
          ((0, 0, .88), (1.5, 12, .33), (2, 7, .64), (3.25, 0, .49)),
          ((0, 1.5, 2.5), (1, 3), (.5, .75, 1.5, 2.5, 3.5)), 1.17, .51, .91, .5),
    Score("blueprint", 114, 41, ((0, MIN), (-3, SUS), (-5, MIN), (-2, MAJ)),
          ((0, 4, 0), (.75, 1, 0), (2, 3, 0), (3.5, 0, 0), (4, 2, 0), (5.75, 1, 0), (6, 4, 0), (7.25, 3, 0)),
          ((0, 0, .87), (1.25, 7, .39), (2.5, 12, .73)),
          ((0, 1.25, 2.75), (1, 3), (.25, .75, 1.5, 2.25, 3.5)), 2.22, .37, .96, .75),
    Score("spectrum", 132, 39, ((0, MIN), (-2, SUS), (3, MAJ), (-5, MIN)),
          ((0, 0, 0), (.75, 2, 0), (1.5, 3, 0), (2.25, 4, 0), (3.5, 2, 0), (4, 3, 0), (4.75, 1, 0), (6, 2, 0), (7, 0, 1)),
          ((0, 0, .74), (1.25, 12, .29), (2, 0, .55), (2.75, 7, .49), (3.5, 12, .26)),
          ((0, 1, 2, 2.75, 3.5), (1, 3), (.25, .5, 1.5, 2.5, 3.25, 3.75)), 1.83, .45, 1.08, .375),
)


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def times(length):
    return np.arange(round(RATE * length)) / RATE


def envelope(t, attack, decay):
    return (1 - np.exp(-t / attack)) * np.exp(-t / decay)


def bass_voice(note, length):
    t = times(length + .18)
    phase = TAU * hz(note) * t
    harmonic = np.sin(2 * phase) * .35 + np.sin(3 * phase) * .17
    sound = np.sin(phase) + harmonic * (.34 + .66 * np.exp(-t / .13))
    return sound * envelope(t, .009, .87) * np.exp(-np.maximum(t - length, 0) / .028)


def pluck(note, index, decay):
    t = times(decay * 6.5)
    phase = TAU * hz(note) * t
    bell = np.sin(phase + index * np.exp(-t / .18) * np.sin(2.003 * phase))
    glass = np.sin(phase * 3.01) * .14 * np.exp(-t / .23)
    return (bell + glass) * envelope(t, .008, decay)


def silk(note, length, bend):
    """Two detuned strings, with a pitch scoop and damped bridge harmonics."""
    t = times(length)
    phase = TAU * hz(note) * (t - bend * .062 * (1 - np.exp(-t / .062)))
    phase += .065 * np.sin(TAU * 5.3 * t)
    voice = np.sin(phase) + .59 * np.sin(phase * 1.003)
    for k in (2, 3, 4, 6):
        voice += np.sin(phase * k * (1 + .00015 * k)) * np.exp(-k * t) / k
    return voice * envelope(t, .004, .33) * np.minimum(1, (length - t) * 21)


def pad_voice(note, length, side):
    t = times(length + .70)
    p = TAU * hz(note) * t
    drift = .24 * np.sin(TAU * .31 * t + side)
    voice = .67 * np.sin(p * (1 + side * .0011) + drift) + .29 * np.sin(p * 2 + .7 * drift)
    return voice * envelope(t, .20, 8) * np.exp(-np.maximum(t - length, 0) / .13)


def percussion(rng):
    t = times(.48)
    kick = np.sin(TAU * (49 * t + 5.9 * (1 - np.exp(-t / .045)))) * envelope(t, .0016, .094)
    white = rng.standard_normal(t.size)
    snare_noise = sosfilt(butter(2, (850, 4100), btype="bandpass", fs=RATE, output="sos"), white)
    hat_noise = sosfilt(butter(3, (4650, 10500), btype="bandpass", fs=RATE, output="sos"), white)
    snare = (snare_noise + .29 * np.sin(TAU * 182 * t)) * envelope(t, .0021, .047)
    hat = hat_noise * envelope(t, .0018, .028)
    return kick, snare, hat


def add(tape, when, signal, gain, pan=0):
    start = round(when * RATE) % len(tape)
    lr = np.array([np.sqrt((1 - pan) / 2), np.sqrt((1 + pan) / 2)])
    wave = signal[:, None] * (gain * lr)
    first = min(len(wave), len(tape) - start)
    tape[start:start + first] += wave[:first]
    if first < len(wave):
        tape[:len(wave) - first] += wave[first:]


def render(score):
    beat = 60 / score.bpm
    backing = np.zeros((round(32 * beat * RATE), 2))
    melody = np.zeros_like(backing)
    kick, snare, hat = percussion(np.random.default_rng(score.bpm))
    for phrase, (transpose, chord) in enumerate(score.chords):
        root = score.root + transpose
        start = phrase * 8 * beat
        for i, interval in enumerate(chord[:4]):
            for side in (-1, 1):
                pad = pad_voice(root + 12 + interval, 7.8 * beat, side)
                add(backing, start, pad, .036 * score.pad, side * (.31 + .10 * i))
        for i, (position, tone, octave) in enumerate(score.melody):
            # The final phrase answers a third higher on the penultimate note.
            degree = (tone + 1) % len(chord) if phrase == 3 and i == len(score.melody) - 2 else tone
            note = root + 24 + chord[degree] + octave * 12
            add(melody, start + position * beat, pluck(note, score.timbre, score.decay),
                .13 if i % 3 else .165, (-1 if i % 2 else 1) * .32)
        # Each district answers the synth melody with a pentatonic cell.
        tones = (0, 2, 4, 7, 9, 12) if chord == MAJ else (0, 3, 5, 7, 10, 12)
        cadence = (0, 2, 3, 4, 3, 2, 0) if phrase % 2 else (3, 5, 4, 3, 2, 1, 0)
        for j, at in enumerate((.5, 1.75, 2.25, 3.5, 5, 5.375, 6.75)):
            degree = cadence[j if score.bpm >= 105 else -j-1]
            voice = silk(root + 24 + tones[degree], 1.65, .066 if j in (0, 4) else .008)
            add(melody, start + at * beat, voice, .075 if score.name != "victoria" else .105,
                .42 if phrase % 2 else -.42)
        for bar in (0, 1):
            origin = start + 4 * bar * beat
            for pos, interval, duration in score.bass:
                add(backing, origin + pos * beat, bass_voice(root + interval, duration * beat), .32)
            for pos in score.drums[0]:
                add(backing, origin + pos * beat, kick, .41 if pos == 0 else .29)
            for pos in score.drums[1]:
                add(backing, origin + pos * beat, snare, .13, -.09)
            for i, pos in enumerate(score.drums[2]):
                add(backing, origin + pos * beat, hat, .075 if i % 2 == 0 else .048, .27)
            if bar and phrase % 2:
                add(melody, origin + 3.5 * beat, pluck(root + 24 + chord[1], .72, .32), .060, -.53)
    # Circular tails preserve the delay and room reflections across the loop boundary.
    delay = round(score.echo * beat * RATE)
    mix = backing + melody + .27 * np.roll(melody[:, ::-1], delay, axis=0) + .095 * np.roll(melody, 2 * delay, axis=0)
    mix += .055 * np.roll(mix[:, ::-1], round(.063 * RATE), axis=0)
    mix -= np.mean(mix, axis=0)
    mix *= min(.125 / np.sqrt(np.mean(mix ** 2)), .71 / np.max(np.abs(mix)))
    pcm = np.rint(mix * 32767).astype("<i2")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "2", "-i", "pipe:0",
                    "-codec:a", "libmp3lame", "-b:a", "80k" if score.name == "academy" else "96k", "-map_metadata", "-1", str(OUTPUT / (score.name + ".mp3"))],
                   input=pcm.tobytes(), check=True)


if __name__ == "__main__":
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for track in SCORES:
        render(track)
