"""The music and the kitchen sounds of "Pancakes My Way": all CC0 (public domain) recordings from opengameart.org, made small and equally loud, and
put into the element #sounds of the game as {name: mp3}.

    python pancakes/tools/sounds.py <folder for the downloads> [page.html]        (needs ffmpeg and numpy)

MUSIC and SOUNDS below are also the list of where everything comes from. A file that is already in the folder is not downloaded again.
"""
import base64, json, re, subprocess, sys, urllib.request, zipfile
from pathlib import Path

import numpy as np

FILES, PAGES, RATE = 'https://opengameart.org/sites/default/files/', 'https://opengameart.org/content/', 44100
# name: (page, file, who made it, from, to, seconds of fading out)
MUSIC = {
    'activity': ('childrens-game-music-4-activity', 'children_soundtrack_4.wav', 'heartade', 0, 52.4, .2),
    'picnic': ('childrens-game-music-1-picnic', 'children_soundtrack_1.wav', 'heartade', 0, 37.2, .2),
    'home': ('childrens-game-music-3-home', 'children_soundtrack_3.wav', 'heartade', 0, 62, 3),
    'ukulele': ('happy-ukelele-island-surfing-theme', 'ukele.mp3', 'Tarush Singhal', 0, 55, 3),
}
# name: (page, file, who made it, [from, to], loudest point, nothing above this pitch, [length of the overlap if it goes round and round])
SOUNDS = {
    'sizzle': ('general-household-sound-effects', 'fryingpan01.wav', 'bretbernhoft', [2.0, 8.4], .5, 6500, .8),
    'birds': ('ambient-bird-sounds', 'birds-isaiah658_0.ogg', 'isaiah658', [0, 24], .5, 7500, 2),
    'shake1': ('general-household-sound-effects', 'shakingcoffeegrounds01.wav', 'bretbernhoft', [.03, .27], .5, 7000),
    'shake2': ('general-household-sound-effects', 'shakingcoffeegrounds01.wav', 'bretbernhoft', [.50, .77], .5, 7000),
    'munch1': ('7-eating-crunches', 'crunch_-_tito.zip/crunch.2.ogg', 'StarNinjas', [.36, .80], .6, 4200),
    'munch2': ('7-eating-crunches', 'crunch_-_tito.zip/crunch.4.ogg', 'StarNinjas', [.10, .50], .6, 4200),
    'munch3': ('7-eating-crunches', 'crunch_-_tito.zip/crunch.6.ogg', 'StarNinjas', [.16, .60], .6, 4200),
    'crunch': ('crunch-sounds-burnt-toast', 'crunch_8.ogg', 'cogitollc', [.03, .55], .6, 6000),
    'crack': ('crunch-sounds-burnt-toast', 'crunch_10.ogg', 'cogitollc', [.15, .42], .6, 8000),
    'put': ('cutlery-sounds', 'cup_on_table_01.ogg', 'TinyWorlds', [.10, .38], .6, 6000),
    'clink': ('cutlery-sounds', 'fork_on_dish_01.ogg', 'TinyWorlds', [0, .26], .5, 7000),
    'tick': ('ticking-clock', 'ticks.zip/ticking clock - tick1.wav', 'bart', [.01, .15], .5, 6000),
    'tock': ('ticking-clock', 'ticks.zip/ticking clock - tick3.wav', 'bart', [0, .15], .5, 6000),
    'ring': ('doorbell-ring', 'doorbell-old-tring.ogg', 'Dub', [.08, 1.5], .5, 6500),
    'bell': ('bell-dingschimes', 'bell_ding4.wav', 'PWL', [.02, 1.7], .6, 7000),
    'pop1': ('pop-sounds', 'pop1.ogg', 'cogitollc', [0, .2], .6, 8000),
    'pop2': ('pop-sounds', 'pop4.ogg', 'cogitollc', [0, .09], .6, 8000),
    'pop3': ('pop-sounds', 'pop7.ogg', 'cogitollc', [0, .13], .6, 8000),
}


def raw(folder, file):
    """The sound as numbers."""
    name, _, inner = file.partition('.zip/')
    path = folder / (name + ('.zip' if inner else '')).replace('%20', ' ')
    if not path.exists():
        ask = urllib.request.Request(FILES + name.replace(' ', '%20') + ('.zip' if inner else ''), headers={'User-Agent': 'Mozilla/5.0'})
        path.write_bytes(urllib.request.urlopen(ask, timeout=300).read())
    data = path.read_bytes()
    if inner:
        pack = zipfile.ZipFile(path)
        data = pack.read(next(n for n in pack.namelist() if n.endswith(inner) and '__MACOSX' not in n))
    out = subprocess.run(['ffmpeg', '-v', 'error', '-i', '-', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], input=data, capture_output=True).stdout
    return np.frombuffer(out, np.float32).astype(np.float64)


def soft(x, top):
    """Without what is above this pitch: no sharp noise for small ears."""
    F = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(F / (1 + (f / top) ** 4), len(x))


def mp3(x, bits):
    return base64.b64encode(subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', bits, '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'],
                                           input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout).decode()


def main():
    folder = Path(sys.argv[1])
    page = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parent.parent / 'pancakes.html'
    out = {}
    for name, (_, file, who, a, b, fade) in MUSIC.items():
        x = raw(folder, file)[int(a * RATE):int(b * RATE)]
        n = int(fade * RATE)
        x[-n:] *= np.cos(np.linspace(0, np.pi / 2, n)) ** 1.5
        x *= .115 / np.sqrt(np.mean(x ** 2))
        x = np.where(np.abs(x) > .6, np.sign(x) * (.6 + .3 * np.tanh((np.abs(x) - .6) / .3)), x)
        out[name] = mp3(x, '64k')
        print(f'{name}: {len(x) / RATE:.1f} s, {len(out[name]) / 1e3:.0f} KB')
    for name, (_, file, who, (a, b), loud, top, *loop) in SOUNDS.items():
        x = soft(raw(folder, file)[int(a * RATE):int(b * RATE)], top)
        if loop:                                            # the end flows into the beginning
            n = int(loop[0] * RATE)
            w = np.linspace(0, 1, n)
            x = np.concatenate([x[:n] * np.sqrt(w) + x[-n:] * np.sqrt(1 - w), x[n:-n]])
        else:
            x[:60] *= np.linspace(0, 1, 60)
            n = min(len(x) // 3, int(.12 * RATE) if b - a < 1 else int(.6 * RATE))
            x[-n:] *= np.linspace(1, 0, n) ** 1.5
        x *= loud / np.abs(x).max()
        out[name] = mp3(x, '40k' if name == 'birds' else '64k')
        print(f'{name}: {len(x) / RATE:.2f} s, loud {np.sqrt(np.mean(x ** 2)):.3f}, {len(out[name]) / 1e3:.0f} KB')
    html = page.read_text(encoding='utf-8')
    place = re.search(r'<script type="text/plain" id="sounds">(.*?)</script>', html, re.S)
    data = json.dumps(out, separators=(',', ':'))
    page.write_text(html[:place.start(1)] + data + html[place.end(1):], encoding='utf-8', newline='\n')
    print(f'{len(data) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
