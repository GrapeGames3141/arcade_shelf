"""Rebuilds every embedded picture from the original paintings and puts them into pigeon.html.

    cd pigeon/references/art-tools
    pip install numpy scipy opencv-python cairocffi
    python build.py                 then: python ../../mirror.py

Order: artlib (cut the props) > mkrig (birds) > mkpeople (jointed people) > mkitems (food, hats, splats, eyes) > mktiles (ground)
> mkart (dress the cast, pack three sheets, write art/out). Contact sheets land in shots/. Only pictures named in the code are packed.
"""
import base64
import json
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
PAGE = HERE.parents[1] / "pigeon.html"


def run(name, *args):
    print("running", name, *args)
    subprocess.run([sys.executable, name, *args], cwd=HERE, check=True)


def main():
    text = PAGE.read_text(encoding="utf-8")
    a = text.index("const ASSETS = ")
    b = text.index("\n</script>", a)
    code = text[:a] + text[b:]
    for name in ("artlib.py", "mkrig.py", "mkpeople.py", "mkitems.py", "mktiles.py"):
        run(name)
    run("mkart.py", "--all")
    names = list(json.loads((HERE / "art/out/atlas.json").read_text())["sp"])
    quoted = set(re.findall(r"['\"]([\w.]+)['\"]", code)) | set(re.findall(r"AT\.(\w+)", code))
    quoted |= {f"splat{i}" for i in range(3)} | {f"helm{i}" for i in range(5)} | {f"{k}{c}" for k in ("eye", "lid", "mad", "shut", "x") for c in "PF"} | {"eyePw", "eyeFw"}
    keep = [n for n in names if n in quoted or n[:2] in ("p.", "f.", "g.")]
    (HERE / "art/used.txt").write_text("\n".join(keep))
    run("mkart.py")
    art = {k: "data:image/webp;base64," + base64.b64encode((HERE / f"art/out/{k}.webp").read_bytes()).decode() for k in ("A", "B", "C", "sky", "line", "tiles")}
    art["atlas"] = json.loads((HERE / "art/out/atlas.json").read_text())
    PAGE.write_text(text[:a] + "const ASSETS = " + json.dumps(art, separators=(",", ":")) + ";" + text[b:], encoding="utf-8", newline="\n")
    print("pigeon.html updated. Now run: python ../../mirror.py")


if __name__ == "__main__":
    main()
