"""The little voices of "The Unicorn Is In": spoken by Kokoro, pitched up, packed into one small recording inside the game.

    python unicorn-is-in/tools/voices.py            (needs: pip install onnxruntime huggingface_hub numpy, and ffmpeg)

It writes the recording into <script id="talk"> and its table of contents into `const WORDS=` of unicorn-is-in.html.
Kokoro-82M is open (Apache 2.0). Its voice jf_nezumi learned from the Koniwa recordings (CC BY 3.0, github.com/koniwa/koniwa).
A line: the sounds in Kokoro's spelling, the voice, how much higher than spoken.
"""
import base64, json, re, subprocess, sys
from pathlib import Path

import numpy as np

A, N = 'jf_alpha', 'jf_nezumi'
LINES = {
    'puppy': {'happy': [('jˈɪp jˈɪp!', A, 1.3), ('ɹˈʌf ɹˈʌf!', A, 1.3)], 'hi': [('ɹˈʌf!', A, 1.35)], 'sad': [('ˈW ˈuː.', N, 1.6)]},
    'kitten': {'happy': [('mjˈu mjˈu!', N, 1.45), ('miˈW miˈW!', N, 1.6)], 'hi': [('mjˈu?', N, 1.6)], 'sad': [('mjˈuː.', N, 1.6)]},
    'bunny': {'happy': [('hˈɑp hˈɑp!', A, 1.35)], 'hi': [('ˈip!', A, 1.4)], 'sad': [('ˈip.', A, 1.35)]},
    'cavy': {'happy': [('wˈik wˈik!', N, 1.45)], 'hi': [('wˈik!', N, 1.45)], 'sad': [('wˈik.', N, 1.45)]},
    'duckling': {'happy': [('kwˈæk kwˈæk!', N, 1.45), ('pˈip pˈip pˈip!', A, 1.3)], 'hi': [('pˈip pˈip!', N, 1.45)], 'sad': [('pˈiːp.', N, 1.6)]},
    'hedgehog': {'happy': [('ˈip ˈip!', A, 1.3)], 'hi': [('hˈi?', N, 1.45)], 'sad': [('ˈO.', A, 1.3)]},
    'lamb': {'happy': [('mˈæː!', N, 1.6), ('bˈæː bˈæː!', N, 1.6)], 'hi': [('bˈæː!', N, 1.6)], 'sad': [('bˈæː.', N, 1.6)]},
    'turtle': {'happy': [('jˈɪpi!', A, 1.3)], 'hi': [('hˈI ðˈɛɹ!', A, 1.3)], 'sad': [('ˈO dˈɪɹ.', A, 1.3)]},
    'parrot': {'happy': [('pɹˈɪɾi bˈɜɹd!', N, 1.3)], 'hi': [('həlˈO!', N, 1.45)], 'sad': [('ˈO nˈO.', N, 1.45)]},
    'dragon': {'happy': [('ɹˈɑ!', N, 1.6)], 'hi': [('ɹˈɔɹ?', N, 1.6)], 'sad': [('ɹˈuː.', N, 1.6)]},
    'unicorn': {'happy': [('jˈA!', N, 1.6), ('hˈi hˈi hˈi!', N, 1.45)], 'hi': [('həlˈO!', N, 1.45), ('hˈi hˈi hˈi!', N, 1.45)]},
    'child': {'happy': [('jˈA!', A, 1.45), ('hˈi hˈi hˈi!', A, 1.3)], 'hi': [('hˈI!', A, 1.3), ('həlˈO!', A, 1.3)], 'thanks': [('θˈæŋk ju!', A, 1.3)], 'bye': [('bˈI bˈI!', A, 1.3)], 'sad': [('ˈO nˈO.', A, 1.3)]},
    'adult': {'happy': [('jˈA!', A, 1.12)], 'hi': [('hˈI!', A, 1.12), ('həlˈO!', A, 1.12)], 'thanks': [('θˈæŋk ju!', A, 1.12)], 'bye': [('bˈI bˈI!', A, 1.12)], 'sad': [('ˈO nˈO.', A, 1.12)]},
    'fx': {'whee': [('wˈiːːː!', N, 1.45)], 'hic': [('hˈɪk!', N, 1.45)], 'nom': [('jˈʌm jˈʌm!', A, 1.3)]},
}
RATE, GAP, LOUD, PEAK = 24000, .08, .13, .7


def speaker():
    import onnxruntime as ort
    from huggingface_hub import hf_hub_download as get
    repo = 'onnx-community/Kokoro-82M-v1.0-ONNX'
    vocab = json.loads(Path(get(repo, 'tokenizer.json')).read_text(encoding='utf-8'))['model']['vocab']
    model = ort.InferenceSession(get(repo, 'onnx/model.onnx'), providers=['CPUExecutionProvider'])
    voices, done = {}, {}

    def say(sounds, voice):
        if voice not in voices:
            voices[voice] = np.fromfile(get(repo, f'voices/{voice}.bin'), np.float32).reshape(-1, 1, 256)
        if (sounds, voice) not in done:
            t = [vocab[c] for c in sounds]
            done[sounds, voice] = model.run(None, {'input_ids': np.array([[0, *t, 0]], np.int64), 'style': voices[voice][len(t)], 'speed': np.array([.85], np.float32)})[0].reshape(-1).astype(np.float64)
        return done[sounds, voice]
    return say


def higher(x, by):
    n, m = len(x), int(len(x) / by)
    spec = np.fft.rfft(x)[:m // 2 + 1]
    return np.fft.irfft(spec, m) * m / n


def clean(x):
    level = np.convolve(np.abs(x), np.ones(240) / 240, 'same')
    on = np.where(level > level.max() * .035)[0]
    x = x[max(0, on[0] - 240):on[-1] + 720]
    x[:96] *= np.linspace(0, 1, 96)
    x[-720:] *= np.linspace(1, 0, 720) ** 1.5
    loud = max(np.sqrt(np.mean(x[i:i + 2400] ** 2)) for i in range(0, max(1, len(x) - 2400), 240))
    return x * min(LOUD / loud, PEAK / np.abs(x).max())


def main():
    page = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'unicorn-is-in.html'
    say, parts, at, words = speaker(), [np.zeros(int(RATE * GAP))], GAP, {}
    for who, moods in LINES.items():
        for mood, lines in moods.items():
            for sounds, voice, by in lines:
                x = clean(higher(say(sounds, voice), by))
                words.setdefault(who, {}).setdefault(mood, []).append([round(at, 3), round(len(x) / RATE, 3)])
                parts += [x, np.zeros(int(RATE * GAP))]
                at = sum(map(len, parts)) / RATE
    x = np.concatenate(parts)
    words['at'] = round(float(np.argmax(np.abs(x) > .03)) / RATE, 4)
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '24k', '-map_metadata', '-1', '-f', 'mp3', '-'], input=(np.clip(x, -1, 1) * 32767).astype('<i2').tobytes(), capture_output=True, check=True).stdout
    s = page.read_text(encoding='utf-8')
    table = re.sub(r'"(\w+)":', r'\1:', json.dumps(words, separators=(',', ':')))
    s, n = re.subn(r'const WORDS=\{.*?\};', lambda _: f'const WORDS={table};', s, count=1)
    assert n, 'no table in the page'
    box = f'<script type="text/plain" id="talk">{base64.b64encode(mp3).decode()}</script>'
    s, n = re.subn(r'<script type="text/plain" id="talk">[^<]*</script>', lambda _: box, s, count=1)
    assert n, 'no place for the recording in the page'
    page.write_text(s, encoding='utf-8', newline='\n')
    print(f'{sum(len(l) for w in LINES.values() for l in w.values())} lines, {len(x) / RATE:.1f} s, {len(mp3) // 1024} KB')


if __name__ == '__main__':
    main()
