"""The voices of "Pancakes My Way": the hen Dot, who reads everything aloud, and the guests. Real sentences, one small recording for each, all inside the game.

    pip install qwen-tts      (and ffmpeg)
    python pancakes/tools/voices.py [--all] [page.html]
    python pancakes/tools/voices.py --invent hen      a new voice for one role, then run it with --all

Qwen3-TTS (Apache 2.0) speaks. Nobody's voice is copied: every role was invented from its description in WHO, and the clip
tools/voices/<role>.flac, which says the text below, keeps that voice the same in all its sentences.
What the guests say is read from `const PHRASES=` in the game, what the hen reads aloud is READ below. A sentence here must
have the same words as in the game, only signs and capitals do not matter. Every sentence is spoken TAKES times: of the takes
in which speech recognition hears exactly these words, the one with the liveliest melody is kept. The recordings go into the
element #talk as {voice: {words: mp3}}. Only new sentences are spoken, --all speaks everything again.
"""
import base64, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
PLEASE = 'Hi doctor! My little pet is not feeling well. Please help us! Yay, thank you so much! You are the best!'
OUCH = 'Hi! Hi! Ouch, please be gentle! Hee hee, that tickles! Yay, thank you, doctor! That is much better!'
CHEF = "Hello, little chef! I am Dot. Let's make pancakes! Ooh, that looks yummy! Ha ha ha! Draw any shape you like! Whee, what a great flip!"
# who: how the voice was described when it was invented, what its clip says
WHO = {
    'hen': ('A cheerful, bubbly young woman who plays a silly little chicken in a puppet show for toddlers: bright high voice, bouncy, warm, funny, very expressive, laughing. American English.', CHEF),
    'pet1': ('A teeny tiny baby bunny in a cartoon: very soft, very high, sweet and cuddly, a little shy, lots of feeling, adorable. Clear American English.', OUCH),
    'pet2': ("An excited little puppy in a children's cartoon. High, bouncy, funny boyish voice, breathless with joy, cute and cheeky, very lively intonation.", OUCH),
    'child': ('A cheerful six-year-old boy in a cartoon, bright, excited, natural and cute, lively. Clear American English.', PLEASE),
}
GROUP = {'hen': '', 'pet1': 'guest', 'pet2': 'guest', 'child': 'guest'}
READ = """
Hello, little chef! I am Dot. Let’s make pancakes! Do you want to play freely, or cook for guests?
Let’s make the batter! Put anything you like into the bowl. Tap me, and I will lay an egg for you! Here comes an egg!
We need a little flour, too. It is very dry. Pour in some milk. Now stir! Draw circles in the bowl with your finger.
Keep stirring until it is smooth. What a pretty color! Mmm, that batter looks yummy! Now we can bake pancakes!
First we need pink batter. First we need blue batter. First we need green batter. First we need chocolate batter.
First we need red batter. First we need yellow batter. First we need orange batter. First we need purple batter.
Put cocoa into the bowl. Put red color into the bowl. Put yellow color into the bowl. Put blue color into the bowl. Put white color into the bowl.
Tap the sponge to get a clean bowl. You can mix in some colors, too! What color will it be? Stir and find out!
You found a new color! Wow, you found every color! Look at all the colors you found! Mix these colors and find out!
Red, yellow and blue can make lots of other colors! White makes it lighter. Black makes it darker.
Now our batter is red! Now our batter is yellow! Now our batter is blue! Now our batter is white!
Now our batter is black! Mmm, chocolate batter! More red than yellow makes red orange! Red and yellow make orange!
More yellow than red makes yellow orange! More yellow than blue makes yellow green! Blue and yellow make green! More blue than yellow makes blue green!
More blue than red makes blue purple! Red and blue make purple! More red than blue makes red purple! Red, yellow and blue make brown!
Red and white make pink! Red, yellow and white make peach! Yellow and white make light yellow! Blue, yellow and white make mint green!
Blue and white make light blue! Red and blue and white make light purple! Brown and white make light brown! Black and white make gray!
Red and black make dark red! Red, yellow and black make brown! Yellow and black make olive green! Blue, yellow and black make dark green!
Blue and black make dark blue! Red and blue and black make dark purple!
Draw a pancake with your finger. Any shape you like! Pick a shape, and then tap the pan.
Our guest wants a heart. Tap the heart, and then tap the pan. Our guest wants a star. Tap the star, and then tap the pan.
Our guest wants a teddy bear. Tap the bear, and then tap the pan. Our guest wants a bunny. Tap the bunny, and then tap the pan.
Our guest wants a kitty. Tap the kitty, and then tap the pan.
Now turn the egg timer. How long should it bake? It is baking! Look at all the little bubbles.
Ding! Tap the pancake to flip it over. Whee, what a great flip! Now the other side. Not yet! It is still soft.
It is done! Tap the pancake to put it on the plate. Careful! It is getting dark. Flip it over now! Take it off the pan now!
Oops, now it is burnt! That is okay. You can give it to me, or make a new one.
Perfect! It is golden and fluffy! Ooh, nice and crispy! Would you like to make one more pancake? We need one more pancake.
Now decorate it! Put everything just where you want it. Tap something you like, and then tap the pancake.
Draw with your finger! You can move everything around. If you don’t want something, give it to me!
Yum, thank you! Mmm, that was tasty! It has a face! Hello, little pancake!
Wow, that looks amazing! I love all the colors! You are a real artist! When you are done, ring the bell.
Good morning! Our café is open. Look, a guest is coming! Listen! What would our guest like?
Something is still missing. Look at the bubble. Everything is there! Ring the bell to serve it.
Enjoy your pancake! You made our guest so happy! Ring the bell to call the next guest.
A present for you! Tap it to open it. Look, a new plate! Look, a new hat for me! Look, something new for our café!
What a wonderful day! Look at all your pancakes! Who would like to eat it? Let’s see! Smile! What a lovely picture!
Shall we make a new pancake? Good night, little chef! Look at all your pictures.
"""
MODEL, TAKES, PART, LOUD, PEAK, BITS = 'Qwen/Qwen3-TTS-12Hz-1.7B-', 3, 6, .15, .86, '48k'


def bare(text):
    return re.sub('[^a-z]+', ' ', re.sub("[’']", '', text.lower())).strip()


def same(a, b):
    """Are these the same words? Nobody writes a giggle or a sigh the same way twice, so they do not count."""
    words = lambda t: [w for w in bare(t).split() if not re.fullmatch('(he+|ha|hi|ho|hee|heh|aww*|oo*h*|ow+|mm+|hm+|ph?ew|whe+|we+|yay|yippee|yep|ya|ah+|wow)+', w)]
    return words(a) == words(b)


def model(kind):
    import torch
    from huggingface_hub import snapshot_download
    from qwen_tts import Qwen3TTSModel
    torch.manual_seed(1)
    return Qwen3TTSModel.from_pretrained(snapshot_download(MODEL + kind, local_files_only=bool(os.environ.get('HF_HUB_OFFLINE'))), device_map='cpu', dtype=torch.bfloat16)


def melody(x, rate=24000):
    """How far the pitch goes up and down, in semitones: about 1.5 sounds like a machine, more than 3 like a cartoon."""
    f, n = [], rate // 20
    for i in range(0, len(x) - n, n // 4):
        z = x[i:i + n] - x[i:i + n].mean()
        if (z ** 2).mean() < 2e-4:
            continue
        a = np.fft.irfft(np.abs(np.fft.rfft(z * np.hanning(n), 4096)) ** 2)[:rate // 60]
        a = a / a[0]
        low = rate // 750
        g = a[low:rate // 70]
        k = int(g.argmax())
        k = next((j for j in range(1, len(g) - 1) if g[j] > .85 * g[k] and g[j] >= g[j - 1] and g[j] >= g[j + 1]), k)
        if g[k] > .42:
            f.append(rate / (k + low))
    return float(np.std(12 * np.log2(np.array(f) / np.median(f)))) if len(f) > 4 else 0.


def heard(clips, rate):
    """What speech recognition hears in every clip."""
    import torch
    from transformers import WhisperForConditionalGeneration, WhisperProcessor
    if not hasattr(heard, 'm'):
        heard.p, heard.m = WhisperProcessor.from_pretrained('openai/whisper-base.en'), WhisperForConditionalGeneration.from_pretrained('openai/whisper-base.en').eval()
    out = []
    for i in range(0, len(clips), 16):
        part = [np.interp(np.arange(0, len(x), rate / 16000), np.arange(len(x)), x).astype(np.float32) for x in clips[i:i + 16]]
        with torch.no_grad():
            out += heard.p.batch_decode(heard.m.generate(heard.p(part, sampling_rate=16000, return_tensors='pt').input_features, max_new_tokens=60), skip_special_tokens=True)
    return out


def finished(x, rate):
    """Trimmed, equally loud, as mp3."""
    x = x.astype(np.float64)
    level = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same'))
    on = np.where(level > level.max() * .025)[0]
    x = x[max(0, on[0] - 600):on[-1] + 1800]
    x[:240] *= np.linspace(0, 1, 240)
    x[-1200:] *= np.linspace(1, 0, 1200) ** 1.5
    level = np.sqrt(np.convolve(x * x, np.ones(480) / 480, 'same'))
    x *= LOUD / np.sqrt(np.mean(level[level > level.max() * .1] ** 2))
    x = np.where(np.abs(x) > PEAK * .8, np.sign(x) * (PEAK * .8 + PEAK * .2 * np.tanh((np.abs(x) - PEAK * .8) / (PEAK * .2))), x)      # only the few highest peaks are rounded off
    mp3 = subprocess.run(['ffmpeg', '-v', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', BITS, '-write_xing', '0', '-id3v2_version', '0', '-f', 'mp3', '-'],
                         input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout
    return base64.b64encode(mp3).decode(), len(x) / rate


def invent(who):
    import soundfile as sf
    m = model('VoiceDesign')
    (x,), rate = m.generate_voice_design(text=WHO[who][1], instruct=WHO[who][0], language='English', max_new_tokens=300)
    (HERE / 'voices').mkdir(exist_ok=True)
    sf.write(HERE / 'voices' / f'{who}.flac', x, rate)
    print(f'{who}: {len(x) / rate:.1f} s, melody {melody(x, rate):.1f}, heard: {heard([x], rate)[0].strip()}')


def speak(job):
    """A few sentences in one voice: [(sentence, mp3, seconds, what was heard if no take was right)]."""
    who, mine = job
    if not hasattr(speak, 'm'):
        speak.m = model('Base')
    part = [q for q in mine for _ in range(TAKES)]
    clip = speak.m.create_voice_clone_prompt(ref_audio=str(HERE / 'voices' / f'{who}.flac'), ref_text=WHO[who][1])
    clips, rate = speak.m.generate_voice_clone(text=part, language='English', voice_clone_prompt=clip, non_streaming_mode=True, max_new_tokens=int(25 + 1.7 * max(map(len, part))))
    words, lively, out = heard(clips, rate), [melody(x, rate) for x in clips], []
    for n in range(0, len(part), TAKES):
        takes = range(n, n + TAKES)
        right = [k for k in takes if same(words[k], part[k])] or takes
        usual = np.median([len(clips[k]) for k in right])
        best = max((k for k in right if len(clips[k]) < usual * 1.35 + rate * .3), key=lambda k: lively[k])
        out.append((part[n], *finished(clips[best], rate), '' if same(words[best], part[n]) else ' / '.join(sorted({words[k].strip() for k in takes}))))
    return who, out


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    if '--invent' in sys.argv:
        return [invent(who) for who in args]
    page = Path(args[0]) if args else HERE.parent / 'pancakes.html'
    html = page.read_text(encoding='utf-8')
    said = json.loads(re.search(r'const PHRASES=(\{.*?\]\}\});', html, re.S)[1])
    want = {}
    for who, group in GROUP.items():
        texts = [READ] if who == 'hen' else []
        for q in re.findall(r'[^.!?]+[.!?]+', ' '.join(texts + [t for m in said.get(group, {}).values() for t in m])):
            want.setdefault((who, bare(q)), q.strip())
    place = re.search(r'<script type="text/plain" id="talk">(.*?)</script>', html, re.S)
    old = json.loads(place[1]) if place[1].startswith('{') and '--all' not in sys.argv else {}
    keep = {who: {w: d for w, d in old.get(who, {}).items() if (who, w) in want and old.get('how', {}).get(who) == WHO[who][0]} for who in WHO}
    new = {who: sorted((q for (o, w), q in want.items() if o == who and w not in keep[who]), key=len) for who in WHO}
    jobs, seconds, count = [(who, L[i:i + PART]) for who, L in new.items() for i in range(0, len(L), PART)], 0, sum(map(len, new.values()))
    data = ''
    # the speech model takes more and more memory, so a fresh process goes on after every third job
    with ProcessPoolExecutor(1, mp_context=get_context('spawn'), max_tasks_per_child=3) as pool:
        for n, (who, out) in enumerate(pool.map(speak, jobs), 1):
            for q, mp3, s, odd in out:
                keep[who][bare(q)] = mp3
                seconds += s
                if odd:
                    print(f'{who}: "{q}" sounds like {odd}')
            data = json.dumps({'how': {k: v[0] for k, v in WHO.items()}, **keep}, separators=(',', ':'))
            page.write_text(html[:place.start(1)] + data + html[place.end(1):], encoding='utf-8', newline='\n')
            print(f'{n} of {len(jobs)} ({who})', flush=True)
    print(f'{len(want)} sentences, {count} new ones ({seconds:.0f} s), recordings {len(data) / 1e6:.2f} MB, page {page.stat().st_size / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
