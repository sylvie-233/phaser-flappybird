"""生成桌面端应用图标：apps/desktop/assets/icon.png（512）与 icon.ico（多尺寸）。

复用与游戏内一致的小鸟像素矩阵，保证视觉统一。
用法：python3 scripts/generate-icons.py
"""

import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "apps", "desktop", "assets")

PALETTE = {
    "K": "#3f2a14",
    "Y": "#f8d800",
    "C": "#fff3c0",
    "W": "#ffffff",
    "E": "#242424",
    "O": "#ff8c1a",
    "P": "#d9700f",
    "R": "#ff5d4d",
    "D": "#c73a30",
}

BIRD_FRAME = [
    "......KKK........",
    "...KKKYYYYKK.....",
    "..KKYYYYYYWWK....",
    ".KKYYYYYYWWEEK...",
    ".KYYYYYYYWWEEKK..",
    ".KRRRRRKYYWWYOOKK",
    ".KRDDRRKYYYYYOOOO",
    ".KDDDDDKCYYYYPPPK",
    ".KKKKKKCCCCYYKKK.",
    "..KCCCCCCCCYK....",
    "...KKCCCCCKK.....",
    ".....KKKKK.......",
]

S = 512
SS = 4
W = S * SS


def build_background() -> Image.Image:
    mask = Image.new("L", (W, W), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, W - 1, W - 1], radius=int(W * 0.22), fill=255
    )

    sky = Image.new("RGB", (W, W))
    sd = ImageDraw.Draw(sky)
    for y in range(W):
        t = y / W
        r = int(0x71 + (0xA9 - 0x71) * t)
        g = int(0xC5 + (0xE4 - 0xC5) * t)
        b = int(0xCF + (0xD8 - 0xCF) * t)
        sd.line([(0, y), (W, y)], fill=(r, g, b))

    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    img.paste(sky, (0, 0), mask)

    d = ImageDraw.Draw(img)

    def cloud(x: float, y: float, s: float) -> None:
        d.ellipse([x, y + 12 * s, x + 72 * s, y + 54 * s], fill="white")
        d.ellipse([x + 42 * s, y, x + 116 * s, y + 54 * s], fill="white")
        d.ellipse([x + 84 * s, y + 14 * s, x + 134 * s, y + 52 * s], fill="white")
        d.rectangle([x + 22 * s, y + 32 * s, x + 122 * s, y + 50 * s], fill="white")

    cloud(44 * SS, 84 * SS, 0.95 * SS)
    cloud(300 * SS, 168 * SS, 0.72 * SS)

    grass_top = int(W * 0.845)
    d.rectangle([0, grass_top, W, W], fill="#8bd94a")
    d.rectangle([0, grass_top, W, grass_top + 5 * SS], fill="#a9e86b")
    d.rectangle([0, grass_top + 16 * SS, W, grass_top + 20 * SS], fill="#5fb52c")
    d.rectangle([0, grass_top + 20 * SS, W, W], fill="#e5d59a")
    for x in range(0, W, 30 * SS):
        d.rectangle(
            [x + 4 * SS, grass_top + 8 * SS, x + 16 * SS, grass_top + 18 * SS],
            fill="#6fc334",
        )
    d.rectangle([0, W - 8 * SS, W, W], fill="#b7a05e")

    return img.resize((S, S), Image.LANCZOS)


def render_bird(scale: int) -> Image.Image:
    cols = len(BIRD_FRAME[0])
    rows = len(BIRD_FRAME)
    img = Image.new("RGBA", (cols * scale, rows * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for y, row in enumerate(BIRD_FRAME):
        for x, ch in enumerate(row):
            color = PALETTE.get(ch)
            if not color:
                continue
            d.rectangle(
                [x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1],
                fill=color,
            )
    return img


def main() -> None:
    os.makedirs(OUT, exist_ok=True)

    icon = build_background()
    bird = render_bird(20)
    pos = ((S - bird.width) // 2, (S - bird.height) // 2 - 6)

    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse(
        [
            pos[0] + 40,
            pos[1] + bird.height - 18,
            pos[0] + bird.width - 40,
            pos[1] + bird.height + 6,
        ],
        fill=(40, 60, 30, 60),
    )
    icon = Image.alpha_composite(icon, shadow)
    icon.paste(bird, pos, bird)

    icon.save(os.path.join(OUT, "icon.png"))
    icon.save(
        os.path.join(OUT, "icon.ico"),
        sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
    )
    icon.resize((256, 256), Image.LANCZOS).save(os.path.join(OUT, "icon-256.png"))
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
