"""Convert the page SVGs in screenshots/ to PNG (needs: pip install cairosvg).
Run: python3 -I scripts/render_png.py <demo_dir>"""
import sys, glob, os
import cairosvg
d = sys.argv[1]
for f in glob.glob(os.path.join(d, "screenshots", "*.svg")):
    cairosvg.svg2png(url=f, write_to=f[:-4] + ".png", output_width=1920)
    print(f[:-4] + ".png")
