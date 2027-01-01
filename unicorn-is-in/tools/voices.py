"""The voices of "The Unicorn Is In": cute cartoon characters that say real sentences, one small recording for each, all inside the game.

    pip install qwen-tts      (and ffmpeg)
    python unicorn-is-in/tools/voices.py [--all] [page.html]
    python unicorn-is-in/tools/voices.py --invent unicorn      a new voice for one role, then run it with --all

Qwen3-TTS (Apache 2.0) speaks. Nobody's voice is copied: every role was invented from its description in WHO, and the clip
tools/voices/<role>.flac, which says one of the three texts below, keeps that voice the same in all its sentences.
What customers, animals and the unicorn say is read from `const PHRASES=` in the game; what the unicorn reads aloud (the line
at the top, cards, big words) is READ below. A sentence here must have the same words as in the game, only signs and capitals
do not matter. Every sentence is spoken TAKES times: of the takes in which speech recognition hears exactly these words, the
one with the liveliest melody is kept. The recordings go into the element #talk as {voice: {words: mp3}}. Only new sentences
are spoken, --all speaks everything again.
"""
import base64, json, os, re, subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from multiprocessing import get_context
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
HELLO = 'Hi there! Welcome to our little pet store! Yay, you did it! Aww, look at this fluffy bunny. Shall we make it feel better?'
PLEASE = 'Hi doctor! My little pet is not feeling well. Please help us! Yay, thank you so much! You are the best!'
OUCH = 'Hi! Hi! Ouch, please be gentle! Hee hee, that tickles! Yay, thank you, doctor! That is much better!'
# who: how the voice was described when it was invented, what its clip says
WHO = {
    'unicorn': ('A warm, playful, soft and squeaky plush-toy unicorn. Childlike, cuddly, light-hearted, sing-song intonation, lots of smile in the voice, gentle and lively. Clear American English.', HELLO),
    'woman': ('Gender: female. Age: 40. Pitch: low female pitch. Texture: warm, round, soft. Emotion: happy, caring, a little playful. American English.', PLEASE),
    'man': ('A deep-voiced big friendly man, like a cuddly cartoon bear: soft, round, low male voice, warm, jolly, smiling, playful ups and downs. American English.', PLEASE),
    'child': ('A cheerful six-year-old boy in a cartoon, bright, excited, natural and cute, lively. Clear American English.', PLEASE),
    'pet1': ('A teeny tiny baby bunny in a cartoon: very soft, very high, sweet and cuddly, a little shy, lots of feeling, adorable. Clear American English.', OUCH),
    'pet2': ("An excited little puppy in a children's cartoon. High, bouncy, funny boyish voice, breathless with joy, cute and cheeky, very lively intonation.", OUCH),
}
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
Wash the dirt off with the sponge. Wash the foam off with the shower. Now dry it with the hair dryer.
Brush until all the knots are gone. Catch all the bugs with the jar. Hold the thermometer to its mouth.
Give it the medicine you see in the bubble. Find the thing in its tummy, and pull it up to its mouth.
Find the broken bone and push it together. Wrap the bandage around the leg. Clean the scratch with the cotton swab.
Now drag a bandage onto the scratch. Hold the bottle to its mouth. Hold this to its chest and listen to its heart.
Oh no, its tummy hurts. Rub the tummy gently. Keep the egg warm. Gently rub the egg. All better! Choose a bow.
The store is open! What a day! There it is! A new home! More room! No room left! We need this! A surprise for you!
Thank you! A baby dragon!
We have enough coins for a new room! Which room shall we build? Look, our house is growing! Now more animals can live with us!
A garden room with grass and carrots! A water room with a big pool! A play room with a ball pit! A star room with a moon to swing on! A cuddle room with a mountain of pillows!
Somebody needs a home! Who shall come and live with us? Shall we take it in? Hooray, it is coming to us! Where shall it live? Pick a room.
It was all alone in the rain. It got lost in the big forest. It is looking for a friend. It has never had a bed of its own. It is a little shy, but very sweet.
It loves to cuddle. It loves to run and play. It was sitting on a cloud, all by itself. It is very hungry and very tired. It had to leave its old home.
All our beds are full. Build a new room, or find a family for a pet. There is still a free bed. Who needs a home? Tap a button to visit another room.
Somebody is hungry! Somebody wants to play! Somebody wants a cuddle! Tap the bubble. Everybody is happy in this room!
Somebody is waiting in the store. Let’s go down! Welcome to your new home! Every room is built! What a big house!
It is coming down to meet its new family.
""" + ' '.join(f'They would love a {k}. The {k} has no home. The {k} needs your help.' for k in KINDS)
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
    page = Path(args[0]) if args else HERE.parent / 'unicorn-is-in.html'
    html = page.read_text(encoding='utf-8')
    said = json.loads(re.search(r'const PHRASES=(\{.*?\]\}\});', html, re.S)[1])
    want = {}
    for who, group in GROUP.items():
        texts = [READ] if who == 'unicorn' else []
        for q in re.findall(r'[^.!?]+[.!?]+', ' '.join(texts + [t for part in (said[group], said.get(who, {})) for m in part.values() for t in m])):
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
