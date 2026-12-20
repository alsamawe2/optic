#!/usr/bin/env python3
"""يولّد نغمات التنبيه الخمس (WAV) للتطبيق: public/sounds (داخل التطبيق/الموقع) + android res/raw (قنوات إشعارات الموبايل).
تشغيل: python3 scripts/make-tones.py"""
import math, struct, wave, os, shutil
SR = 22050
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def env(t, dur, atk=0.012, rel=0.06, decay=0.0):
    a = min(1.0, t / atk) if atk else 1.0
    r = min(1.0, (dur - t) / rel) if rel else 1.0
    return a * max(0.0, r) * (math.exp(-decay * t) if decay else 1.0)

def note(freq, dur, vol=0.8, partials=((1, 1.0),), decay=0.0, shape='sine'):
    out = []
    for i in range(int(SR * dur)):
        t = i / SR
        s = 0.0
        for mult, amp in partials:
            ph = 2 * math.pi * freq * mult * t
            if shape == 'tri': s += amp * (2 / math.pi) * math.asin(math.sin(ph))
            elif shape == 'sq': s += amp * math.tanh(3 * math.sin(ph))
            else: s += amp * math.sin(ph)
        out.append(vol * s * env(t, dur, decay=decay))
    return out

def mix(parts, total):
    buf = [0.0] * int(SR * total)
    for start, samples in parts:
        o = int(SR * start)
        for i, v in enumerate(samples):
            if o + i < len(buf): buf[o + i] += v
    return buf

def save(name, buf):
    peak = max(1e-9, max(abs(x) for x in buf))
    g = 0.88 / peak
    for d in (os.path.join(root, 'public', 'sounds'), os.path.join(root, 'android', 'app', 'src', 'main', 'res', 'raw')):
        os.makedirs(d, exist_ok=True)
        with wave.open(os.path.join(d, name), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
            w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, x * g)) * 32767)) for x in buf))

# 1) رنّة: ثلاث نوتات صاعدة
save('tone1.wav', mix([(0.00, note(1046.5, 0.55, partials=((1, 1), (2, .25)), decay=3.5)),
                       (0.17, note(1318.5, 0.55, partials=((1, 1), (2, .25)), decay=3.5)),
                       (0.34, note(1568.0, 0.80, partials=((1, 1), (2, .25)), decay=3.0))], 1.2))
# 2) جرس: ضربتان بجرس معدني
bell = ((1, 1), (2.0, .5), (2.76, .35), (5.4, .2))
save('tone2.wav', mix([(0.00, note(880, 1.0, partials=bell, decay=3.2)), (0.75, note(880, 1.0, partials=bell, decay=3.2))], 1.8))
# 3) نبضات: ثلاث نبضات قصيرة
save('tone3.wav', mix([(k * 0.24, note(1250, 0.13, vol=.7, shape='sq', atk=0.006, rel=0.03) if False else note(1250, 0.13, vol=.7, shape='sq')) for k in range(3)], 0.85))
# 4) هادئة: نغمتان هابطتان ناعمتان
save('tone4.wav', mix([(0.00, note(659.3, 0.9, partials=((1, 1), (2, .15)), decay=2.2)),
                       (0.45, note(523.3, 1.0, partials=((1, 1), (2, .15)), decay=2.2))], 1.5))
# 5) عاجلة: تناوب نغمتين بسرعة
save('tone5.wav', mix([(k * 0.16, note(880 if k % 2 == 0 else 659.3, 0.15, vol=.75, shape='tri')) for k in range(6)], 1.0))
print('ok')
