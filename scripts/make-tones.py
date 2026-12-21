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

def note(freq, dur, vol=0.8, partials=((1, 1.0),), decay=0.0, shape='sine', atk=0.012):
    out = []
    for i in range(int(SR * dur)):
        t = i / SR
        s = 0.0
        for mult, amp in partials:
            ph = 2 * math.pi * freq * mult * t
            if shape == 'tri': s += amp * (2 / math.pi) * math.asin(math.sin(ph))
            elif shape == 'sq': s += amp * math.tanh(3 * math.sin(ph))
            else: s += amp * math.sin(ph)
        out.append(vol * s * env(t, dur, atk=atk, decay=decay))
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

# 1) رنّة: ثلاث نوتات صاعدة. هذي النغمة ثابتة (ما تتغير): إذا الملف موجود ما ينكتب فوقه
if not os.path.exists(os.path.join(root, 'public', 'sounds', 'tone1.wav')):
    save('tone1.wav', mix([(0.00, note(1046.5, 0.55, partials=((1, 1), (2, .25)), decay=3.5)),
                           (0.17, note(1318.5, 0.55, partials=((1, 1), (2, .25)), decay=3.5)),
                           (0.34, note(1568.0, 0.80, partials=((1, 1), (2, .25)), decay=3.0))], 1.2))
# النغمات 2-5: قصيرة (أقل من ثانية) وناعمة، بدون أصوات حادة أو صفارات

# 2) قطرة: نغمتان صاعدتان بصوت ماريمبا
marimba = ((1, 1), (4.0, .25), (9.2, .06))
save('tone2.wav', mix([(0.00, note(880.0, 0.42, vol=.8, partials=marimba, decay=9, atk=0.006)),
                       (0.14, note(1318.5, 0.55, vol=.8, partials=marimba, decay=8, atk=0.006))], 0.72))
# 3) زجاج: «دينغ-دونغ» زجاجي هابط
glass = ((1, 1), (2.0, .35), (3.01, .18))
save('tone3.wav', mix([(0.00, note(1318.5, 0.60, partials=glass, decay=6)),
                       (0.20, note(1046.5, 0.70, partials=glass, decay=5.5))], 0.88))
# 4) كريستال: نقرتان لامعتان ناعمتان
crystal = ((1, 1), (2.4, .4), (5.2, .18))
save('tone4.wav', mix([(0.00, note(1760.0, 0.40, vol=.75, partials=crystal, decay=10)),
                       (0.16, note(2093.0, 0.50, vol=.75, partials=crystal, decay=9))], 0.72))
# 5) قيثارة: ثلاث نقرات سريعة (صعود-نزول-صعود)
pluck = ((1, 1), (2, .5), (3, .25), (4, .12))
save('tone5.wav', mix([(0.00, note(1046.5, 0.40, partials=pluck, decay=8)),
                       (0.12, note(784.0, 0.40, partials=pluck, decay=8)),
                       (0.24, note(1318.5, 0.60, partials=pluck, decay=7))], 0.85))
print('ok')
