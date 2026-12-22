"""Joins what record-demo.cjs filmed into one 1080p video with a quiet, synthesised track.
   python3 scripts/cut-demo.py out/ demo.mp4      (needs ffmpeg and numpy)
"""
import subprocess, sys, wave
import numpy as np

src, out = sys.argv[1].rstrip("/"), sys.argv[2]
length = lambda f: float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
desk, phone, end, fade = length(f"{src}/desktop.mp4"), length(f"{src}/phone.mp4"), 4.0, 0.4
total = desk + phone + end - 2 * fade

# Soft bells on a pentatonic scale over a low chord: nothing sampled, nothing to credit.
rate = 44100
n = int(total * rate)
mix = np.zeros((n, 2))
rng = np.random.default_rng(7)
t = np.arange(n) / rate
for i, chord in enumerate([(130.8, 196.0, 329.6), (110.0, 164.8, 261.6), (87.3, 174.6, 261.6), (98.0, 196.0, 293.7)] * 8):
    a, b = i * 8.0, i * 8.0 + 9.5
    if a >= total:
        break
    k = (t >= a) & (t < b)
    env = np.clip((t[k] - a) / 2.5, 0, 1) * np.clip((b - t[k]) / 2.5, 0, 1)
    for f in chord:
        mix[k] += (0.045 * env * np.sin(2 * np.pi * f * t[k]))[:, None]
scale = [523.3, 587.3, 659.3, 784.0, 880.0, 1046.5]
at, step = 0.6, 2
while at < total - 3:
    step = int(np.clip(step + rng.integers(-2, 3), 0, len(scale) - 1))
    s = np.arange(int(2.6 * rate)) / rate
    note = np.exp(-2.4 * s) * (np.sin(2 * np.pi * scale[step] * s) + 0.25 * np.exp(-3 * s) * np.sin(2 * np.pi * 2.76 * scale[step] * s)) * np.clip(s / 0.006, 0, 1)
    i = int(at * rate)
    m = min(len(note), n - i)
    pan = rng.uniform(0.35, 0.65)
    mix[i:i + m] += 0.09 * note[:m, None] * [1 - pan, pan]
    at += rng.choice([1.0, 1.0, 2.0])
mix *= (np.clip(t / 1.5, 0, 1) * np.clip((total - t) / 2.5, 0, 1))[:, None]
mix *= 0.35 / np.abs(mix).max()
with wave.open(f"{src}/track.wav", "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(rate)
    w.writeframes((mix * 32767).astype("<i2").tobytes())

graph = (
    f"color=c=0xffffff:s=1920x1080:r=30:d={phone}[bg];[1:v]scale=-2:886,crop=432:886[p];[bg][p]overlay=1180:42[q];[q][2:v]overlay=0:0,format=yuv420p,fps=30,settb=AVTB[ph];"
    f"[0:v]fps=30,format=yuv420p,settb=AVTB[d];[3:v]fps=30,format=yuv420p,settb=AVTB[e];"
    f"[d][ph]xfade=transition=fade:duration={fade}:offset={desk - fade}[x];"
    f"[x][e]xfade=transition=fade:duration={fade}:offset={desk + phone - 2 * fade}[v]"
)
subprocess.check_call(["ffmpeg", "-y", "-v", "error", "-i", f"{src}/desktop.mp4", "-i", f"{src}/phone.mp4", "-i", f"{src}/phone-frame.png", "-loop", "1", "-t", str(end), "-i", f"{src}/end.png", "-i", f"{src}/track.wav",
                       "-filter_complex", graph, "-map", "[v]", "-map", "4:a", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest", out])
print(f"{total:.1f} s")
