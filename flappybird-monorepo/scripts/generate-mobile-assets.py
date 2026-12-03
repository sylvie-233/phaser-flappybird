"""生成 Capacitor 移动端打包资源：apps/mobile/assets/

- icon.png   1024×1024：应用图标（@capacitor/assets 据此生成 Android 各密度图标与自适应图标）
- splash.png 2732×2732：启动闪屏背景

复用与游戏 / 桌面端一致的小鸟像素矩阵，保证三端视觉统一。
用法：python3 scripts/generate-mobile-assets.py
"""

import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "apps", "mobile", "assets")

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


def sky_gradient(draw: ImageDraw.ImageDraw, width: int, height: int) -> None:
    """竖直天空渐变（与游戏天空 PNG 同色）"""
    for y in range(height):
        t = y / height
        r = int(0x71 + (0xA9 - 0x71) * t)
        g = int(0xC5 + (0xE4 - 0xC5) * t)
        b = int(0xCF + (0xD8 - 0xCF) * t)
        draw.line([(0, y), (width, y)], fill=(r, g, b))


def draw_cloud(draw: ImageDraw.ImageDraw, x: float, y: float, s: float) -> None:
    draw.ellipse([x, y + 12 * s, x + 72 * s, y + 54 * s], fill="white")
    draw.ellipse([x + 42 * s, y, x + 116 * s, y + 54 * s], fill="white")
    draw.ellipse([x + 84 * s, y + 14 * s, x + 134 * s, y + 52 * s], fill="white")
    draw.rectangle([x + 22 * s, y + 32 * s, x + 122 * s, y + 50 * s], fill="white")


def draw_ground(draw: ImageDraw.ImageDraw, width: int, top: int) -> None:
    draw.rectangle([0, top, width, top + int(width * 0.012)], fill="#a9e86b")
    draw.rectangle([0, top, width, top + int(width * 0.06)], fill="#8bd94a")
    draw.rectangle([0, top + int(width * 0.06), width, width], fill="#e5d59a")
    step = max(8, width // 40)
    for x in range(0, width, step * 2):
        draw.rectangle(
            [x + step // 2, top + int(width * 0.03), x + step, top + int(width * 0.065)],
            fill="#6fc334",
        )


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


def make_icon(size: int = 1024) -> Image.Image:
    """全幅方形图标：天空 + 云 + 草地 + 居中大鸟。

    注意：Android / iOS 启动器会自行裁切遮罩，源图不要做圆角或透明留白。
    """
    ss = 2
    big = size * ss

    img = Image.new("RGB", (big, big))
    d = ImageDraw.Draw(img)
    sky_gradient(d, big, big)

    draw_cloud(d, big * 0.08, big * 0.10, big / 2732 * 2.2)
    draw_cloud(d, big * 0.58, big * 0.20, big / 2732 * 1.7)
    draw_ground(d, big, int(big * 0.845))

    bird = render_bird(40 * ss)
    pos = ((big - bird.width) // 2, (big - bird.height) // 2 - big // 64)
    img = img.convert("RGBA")
    shadow = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        [
            pos[0] + bird.width // 8,
            pos[1] + bird.height - 20 * ss,
            pos[0] + bird.width - bird.width // 8,
            pos[1] + bird.height + 8 * ss,
        ],
        fill=(40, 60, 30, 60),
    )
    img = Image.alpha_composite(img, shadow)
    img.paste(bird, pos, bird)

    return img.convert("RGB").resize((size, size), Image.LANCZOS)


def make_splash(size: int = 2732) -> Image.Image:
    """启动闪屏：天空 + 云 + 底部草地 + 大鸟（@capacitor/assets 会自动裁切各密度）"""
    img = Image.new("RGB", (size, size))
    d = ImageDraw.Draw(img)
    sky_gradient(d, size, size)

    draw_cloud(d, size * 0.10, size * 0.12, size / 2732 * 4.2)
    draw_cloud(d, size * 0.55, size * 0.26, size / 2732 * 3.0)
    draw_cloud(d, size * 0.02, size * 0.40, size / 2732 * 2.4)
    draw_ground(d, size, int(size * 0.78))

    bird = render_bird(56)
    pos = ((size - bird.width) // 2, int(size * 0.42))
    shadow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).ellipse(
        [
            pos[0] + 60,
            pos[1] + bird.height - 22,
            pos[0] + bird.width - 60,
            pos[1] + bird.height + 10,
        ],
        fill=(40, 60, 30, 70),
    )
    img = Image.alpha_composite(img.convert("RGBA"), shadow)
    img.paste(bird, pos, bird)
    return img.convert("RGB")


def main() -> None:
    os.makedirs(OUT, exist_ok=True)

    make_icon(1024).save(os.path.join(OUT, "icon.png"))
    make_splash(2732).save(os.path.join(OUT, "splash.png"))
    print("mobile assets written to", OUT)


if __name__ == "__main__":
    main()
