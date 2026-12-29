"""The voices of "The Unicorn Is In": real sentences in natural voices, one small recording for each, all inside the game.

    pip install onnxruntime huggingface_hub numpy && pip install --no-deps misaki      (and ffmpeg)
    python unicorn-is-in/tools/voices.py [--all] [page.html]

Kokoro-82M (Apache 2.0) speaks, misaki's dictionary knows how words sound. What customers, animals and the unicorn say
is read from `const PHRASES=` in the game; what the unicorn reads aloud (the line at the top, cards, big words) is READ below.
A sentence here must have the same words as in the game, only signs and capitals do not matter. The recordings go into the
element #talk as {voice: {words: mp3}}. Only new sentences are spoken, --all speaks everything again.
"""
import base64, glob, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np

# who: the voice, how much higher (never above 1.2: higher is no person any more), how fast
WHO = {'unicorn': ('af_heart', 1.0, .90), 'woman': ('af_nova', 1.0, .92), 'man': ('am_michael', 1.0, .92),
       'child': ('af_sarah', 1.18, .80), 'pet1': ('af_bella', 1.2, .78), 'pet2': ('af_nova', 1.2, .78)}
GROUP = {'woman': 'adult', 'man': 'adult', 'child': 'child', 'pet1': 'pet', 'pet2': 'pet', 'unicorn': 'unicorn'}
KINDS = ['puppy', 'kitten', 'bunny', 'duckling', 'guinea pig', 'hedgehog', 'lamb', 'turtle', 'parrot', 'baby dragon']
READ = """
Your own pet store! Open the store, and animals come in. Tap one to help it. You get coins for every animal you help.
Buy beds and toys, and make your store bigger. Find a family for every pet.
The line at the top always tells you what to do. Tap it to hear it again. What is your store called?
Tap the table. This is where you help the animals. Now tap the counter. Now tap the bed for your first puppy.
Choose the walls you like best. Now open the store. Somebody needs your help! Buy something for your pets. You earned coins.
Not enough coins! Open the store and help animals to earn more. Say good night. Tomorrow you can earn more.
Somebody is waiting for your help. Help animals to earn more. Somebody is waiting for you. Make your store pretty.
Then open it to help the animals. Drag it over to them. Somebody brought an egg! Tap it. Tap it to help.
Everybody is tired. Tap the moon to say good night. Look, somebody is coming! Your store is ready. Open it!
Open the store and help animals to earn coins. Open the store! The next animals are waiting.
Only one more pet until the party. Only two more pets until the party. Only three more pets until the party.
Only four more pets until the party. Only five more pets until the party.
It is a little scared. Pet it gently. Drag the tweezers to the thorn and pull it out.
Now drag a bandage to where it hurts. Now drag a bandage onto the paw. Pull off all the prickly balls with the tweezers.
Rub the dirt off with the sponge. Wash the foam off with the shower. Now dry it with the hair dryer.
Brush until all the knots are gone. Catch all the bugs with the jar. Hold the thermometer to its mouth.
Give it the medicine you see in the bubble. Find the thing in its tummy, and pull it up to its mouth.
Find the broken bone and push it together. Wrap the bandage around the leg. Clean the scratch with the cotton swab.
Now drag a bandage onto the scratch. Hold the bottle to its mouth. Hold this to its chest and listen to its heart.
Its tummy hurts. Rub it gently. Keep the egg warm. All better! Choose a bow.
The store is open! What a day! There it is! A new home! More room! No room left! We need this! A surprise for you!
Thank you! A baby dragon!
""" + ' '.join(f'They would love a {k}. The {k} has no home. The {k} needs your help.' for k in KINDS)
# sounds that the dictionary does not know or knows for another meaning
SOUNDS = {'a': 'ɐ', 'an': 'ən', 'of': 'əv', 'i': 'ˌI', "let's": 'lˈɛts', "can't": 'kˈænt', "don't": 'dˈOnt', 'whee': 'wˈiː', 'yummy': 'jˈʌmi',
          'hooray': 'həɹˈA', 'ooh': 'ˈu', 'yay': 'jˈA', 'swab': 'swˈɑb'}
RATE, LOUD, PEAK, REPO = 24000, .15, .82, 'onnx-community/Kokoro-82M-v1.0-ONNX'


def bare(text):
    return re.sub('[^a-z]+', ' ', re.sub("[’']", '', text.lower())).strip()


def dictionary():
    import importlib.util
    at = Path(importlib.util.find_spec('misaki').submodule_search_locations[0]) / 'data'
    return {**json.loads((at / 'us_silver.json').read_text(encoding='utf-8')), **json.loads((at / 'us_gold.json').read_text(encoding='utf-8'))}


def sounds(book, text):
    def of(w):
        if w in SOUNDS:
            return SOUNDS[w]
        for k in (w, w.capitalize()):
            if k in book:
                return book[k]['DEFAULT'] if isinstance(book[k], dict) else book[k]
        if w.endswith('s') and w[:-1] in book:
            s = of(w[:-1])
            return s + ('ᵻz' if s[-1] in 'szʃʒʧʤ' else 's' if s[-1] in 'ptkfθ' else 'z')
        raise SystemExit(f'"{w}" is not in the dictionary: add it to SOUNDS')
    words, out = re.findall(r"[a-z']+|[.,!?]", text.lower().replace('’', "'")), ''
    for i, w in enumerate(words):
        if not w[0].isalpha():
            out += w
            continue
        after = words[i + 1] if i + 1 < len(words) and words[i + 1][0].isalpha() else ''
        vowel = after and of(after).lstrip('ˈˌ')[0] in 'aeiouæɑɔəɛɜɪʊʌᵻAIOQWY'
        s = ('ði' if vowel else 'ðə') if w == 'the' else ('tʊ' if vowel else 'tə') if w == 'to' and after else of(w)
        out += (' ' if out else '') + s
    return out


MODEL = {}


def spoken(job):
    """One sentence -> mp3: spoken, made higher, trimmed, equally loud."""
    who, text, ipa = job
    voice, higher, speed = WHO[who]
    from huggingface_hub import hf_hub_download as get
    if not MODEL:
        import onnxruntime as ort
        o = ort.SessionOptions()
        o.intra_op_num_threads = 1
        MODEL['run'] = ort.InferenceSession(get(REPO, 'onnx/model.onnx'), o, providers=['CPUExecutionProvider'])
        MODEL['vocab'] = json.loads(Path(get(REPO, 'tokenizer.json')).read_text(encoding='utf-8'))['model']['vocab']
    if voice not in MODEL:
        MODEL[voice] = np.fromfile(get(REPO, f'voices/{voice}.bin'), np.float32).reshape(-1, 1, 256)
    t = [MODEL['vocab'][c] for c in ipa]
    x = MODEL['run'].run(None, {'input_ids': np.array([[0, *t, 0]], np.int64), 'style': MODEL[voice][len(t)], 'speed': np.array([speed], np.float32)})[0].reshape(-1).astype(np.float64)
    n, m = len(x), int(len(x) / higher)
    x = np.fft.irfft(np.fft.rfft(x)[:m // 2 + 1], m) * m / n
    level = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same'))
    on = np.where(level > level.max() * .02)[0]
    x = x[max(0, on[0] - 480):on[-1] + 1200]
    x[:120] *= np.linspace(0, 1, 120)
    x[-960:] *= np.linspace(1, 0, 960) ** 1.5
    level = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same'))
    x *= LOUD / np.sqrt(np.mean(level[level > level.max() * .1] ** 2))
    x = np.tanh(x / PEAK) * PEAK      # rounds off the few highest peaks instead of making the whole sentence softer
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '32k', '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'],
                         input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return who, bare(text), base64.b64encode(mp3).decode(), len(x) / RATE


def main():
    args = [a for a in sys.argv[1:] if a != '--all']
    page = Path(args[0]) if args else Path(__file__).resolve().parent.parent / 'unicorn-is-in.html'
    html = page.read_text(encoding='utf-8')
    said = json.loads(re.search(r'const PHRASES=(\{.*?\]\}\});', html, re.S)[1])
    want = {}
    for who, group in GROUP.items():
        texts = [READ] if who == 'unicorn' else []
        for q in re.findall(r'[^.!?]+[.!?]+', ' '.join(texts + [t for m in said[group].values() for t in m])):
            want.setdefault((who, bare(q)), q.strip())
    place = re.search(r'<script type="text/plain" id="talk">(.*?)</script>', html, re.S)
    old = json.loads(place[1]) if place[1].startswith('{') and '--all' not in sys.argv else {}
    keep = {who: {w: d for w, d in old.get(who, {}).items() if (who, w) in want and old.get('how', {}).get(who) == list(WHO[who])} for who in WHO}
    book = dictionary()
    jobs = [(who, q, sounds(book, q)) for (who, w), q in want.items() if w not in keep[who]]
    seconds = 0
    if jobs:
        with ProcessPoolExecutor(min(4, os.cpu_count() or 1)) as pool:
            for who, w, mp3, s in pool.map(spoken, jobs, chunksize=4):
                keep[who][w] = mp3
                seconds += s
    data = json.dumps({'how': {k: list(v) for k, v in WHO.items()}, **keep}, separators=(',', ':'))
    page.write_text(html[:place.start(1)] + data + html[place.end(1):], encoding='utf-8', newline='\n')
    print(f'{len(want)} sentences, {len(jobs)} new ones ({seconds:.0f} s), recordings {len(data) / 1e6:.2f} MB, page {page.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
