"""Where the original paintings live. Set PAINT to use another copy."""
import os
S = os.environ.get("PAINT", r"E:\AI Projects\games\Peregrine\assets\generated").rstrip("/\\") + "/"
os.makedirs("art/out", exist_ok=True)
os.makedirs("shots", exist_ok=True)
