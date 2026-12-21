from PIL import Image, ImageDraw

def make_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    s = size * 4
    # clay rounded background
    pad = int(s * 0.08)
    r = int(s * 0.28)
    d.rounded_rectangle([pad, pad, s - pad, s - pad], radius=r, fill=(124, 92, 255, 255))
    d.rounded_rectangle([pad, pad, s - pad, int(s * 0.86)], radius=r, fill=(154, 128, 255, 255))
    # mascot blob
    cx, cy = s // 2, int(s * 0.55)
    bw, bh = int(s * 0.27), int(s * 0.24)
    d.ellipse([cx - bw, cy - bh, cx + bw, cy + bh], fill=(255, 255, 255, 255))
    eye = max(2, int(s * 0.035))
    d.ellipse([cx - int(bw * 0.45) - eye, cy - eye, cx - int(bw * 0.45) + eye, cy + eye], fill=(45, 36, 56, 255))
    d.ellipse([cx + int(bw * 0.45) - eye, cy - eye, cx + int(bw * 0.45) + eye, cy + eye], fill=(45, 36, 56, 255))
    # mint snake dot
    d.ellipse([cx - int(s * 0.07), int(s * 0.16), cx + int(s * 0.07), int(s * 0.30)], fill=(127, 224, 176, 255))
    return img.resize((size, size), Image.LANCZOS)

out = "src-tauri/icons"
for size, name in [(32, "32x32.png"), (128, "128x128.png"), (512, "icon.png")]:
    make_icon(size).save(f"{out}/{name}")
make_icon(256).save(f"{out}/icon.ico", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
print("icons written")
