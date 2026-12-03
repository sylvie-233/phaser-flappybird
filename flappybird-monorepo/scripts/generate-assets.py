"""生成游戏像素素材 PNG（写入 packages/game/assets/）。

素材与游戏逻辑解耦，作为普通静态图片方便复用、替换（可用任意像素画工具再编辑）。
用法：python3 scripts/generate-assets.py
"""

import os

from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "packages", "game", "assets")

# ---------- 小鸟 ----------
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

BIRD_SCALE = 2
BIRD_FRAMES = [
    # 翅膀上
    [
        "......KKK........",
        "...KKKYYYYKK.....",
        "..KKYYYYYYWWK....",
        ".KKYYYYYYWWEEK...",
        ".KRRRRRKYWWEEKK..",
        ".KRDDRRKYYWWYOOKK",
        ".KDDDDDKYYYYYOOOO",
        ".KKKKKKCCYYYYPPPK",
        ".KYCCCCCCCCYYKKK.",
        "..KCCCCCCCCYK....",
        "...KKCCCCCKK.....",
        ".....KKKKK.......",
    ],
    # 翅膀中
    [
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
    ],
    # 翅膀下
    [
        "......KKK........",
        "...KKKYYYYKK.....",
        "..KKYYYYYYWWK....",
        ".KKYYYYYYWWEEK...",
        ".KYYYYYYYWWEEKK..",
        ".KYYYYYYYYWWYOOKK",
        ".KRRRRRKYYYYYOOOO",
        ".KRDDRRKCYYYYPPPK",
        ".KDDDDDKCCCYYKKK.",
        "..KKKKKCCCCYK....",
        "...KKCCCCCKK.....",
        ".....KKKKK.......",
    ],
]


def render_bird(frame: list[str], scale: int) -> Image.Image:
    cols = len(frame[0])
    rows = len(frame)
    img = Image.new("RGBA", (cols * scale, rows * scale), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for y, row in enumerate(frame):
        for x, ch in enumerate(row):
            color = PALETTE.get(ch)
            if not color:
                continue
            d.rectangle(
                [x * scale, y * scale, (x + 1) * scale - 1, (y + 1) * scale - 1],
                fill=color,
            )
    return img


# ---------- 管道 ----------
PIPE_BODY_RAMP = [
    (0, 2, "#2f5e14"),
    (2, 3, "#b9ef6f"),
    (5, 3, "#9fe24f"),
    (8, 4, "#82cf35"),
    (12, 14, "#74bf2e"),
    (26, 16, "#62aa24"),
    (42, 6, "#54981d"),
    (48, 2, "#3d7413"),
    (50, 2, "#2f5e14"),
]

PIPE_CAP_RAMP = [
    (0, 2, "#2f5e14"),
    (2, 3, "#b9ef6f"),
    (5, 4, "#9fe24f"),
    (9, 5, "#82cf35"),
    (14, 16, "#74bf2e"),
    (30, 16, "#62aa24"),
    (46, 6, "#54981d"),
    (52, 2, "#3d7413"),
    (54, 4, "#2f5e14"),
]


def paint_ramp(img: Image.Image, ramp, height: int) -> None:
    d = ImageDraw.Draw(img)
    for x, width, color in ramp:
        d.rectangle([x, 0, x + width - 1, height - 1], fill=color)


def make_pipe_body() -> Image.Image:
    img = Image.new("RGBA", (52, 32), "#74bf2e")
    paint_ramp(img, PIPE_BODY_RAMP, 32)
    d = ImageDraw.Draw(img)
    d.rectangle([2, 0, 49, 1], fill="#8fd94a")
    return img


def make_pipe_cap() -> Image.Image:
    img = Image.new("RGBA", (58, 26), "#74bf2e")
    paint_ramp(img, PIPE_CAP_RAMP, 26)
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 57, 1], fill="#2f5e14")
    d.rectangle([0, 24, 57, 25], fill="#2f5e14")
    d.rectangle([2, 2, 55, 3], fill="#8fd94a")
    return img


# ---------- 地面 / 云 / 天空 / 城市 ----------


def make_ground() -> Image.Image:
    img = Image.new("RGBA", (24, 96), "#e5d59a")
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, 23, 11], fill="#8bd94a")
    d.rectangle([0, 0, 23, 1], fill="#a9e86b")
    d.rectangle([0, 11, 23, 12], fill="#5fb52c")
    for x in range(0, 24, 8):
        d.rectangle([x, 8, x + 3, 10], fill="#6fc334")
        d.rectangle([x + 4, 6, x + 5, 10], fill="#6fc334")
    for y in range(14, 96, 8):
        d.rectangle([0, y, 23, y], fill="#d8c78c")
        d.point((3, y + 4), fill="#cdb97a")
        d.point((14, y + 2), fill="#cdb97a")
        d.point((20, y + 5), fill="#cdb97a")
    d.rectangle([0, 92, 23, 95], fill="#b7a05e")
    return img


def draw_cloud(d: ImageDraw.ImageDraw, x: float, y: float, s: float) -> None:
    d.ellipse([x, y + 12 * s, x + 72 * s, y + 54 * s], fill="white")
    d.ellipse([x + 42 * s, y, x + 116 * s, y + 54 * s], fill="white")
    d.ellipse([x + 84 * s, y + 14 * s, x + 134 * s, y + 52 * s], fill="white")
    d.rectangle([x + 22 * s, y + 32 * s, x + 122 * s, y + 50 * s], fill="white")
    d.ellipse(
        [x + 30 * s, y + 40 * s, x + 110 * s, y + 56 * s], fill="#e4f6f4"
    )


def make_clouds(variant: int) -> Image.Image:
    img = Image.new("RGBA", (288, 48), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if variant == 0:
        draw_cloud(d, 16, 4, 0.9)
        draw_cloud(d, 168, 18, 0.72)
    else:
        draw_cloud(d, 70, 6, 1.02)
        draw_cloud(d, 214, 22, 0.8)
    return img


def make_sky() -> Image.Image:
    img = Image.new("RGBA", (288, 512))
    d = ImageDraw.Draw(img)
    for y in range(512):
        t = y / 512
        r = int(0x71 + (0xA9 - 0x71) * t)
        g = int(0xC5 + (0xE4 - 0xC5) * t)
        b = int(0xCF + (0xD8 - 0xCF) * t)
        d.line([(0, y), (287, y)], fill=(r, g, b))
    return img


CITY_BUILDINGS = [
    (0, 70, 24),
    (26, 46, 34),
    (56, 58, 18),
    (78, 38, 28),
    (110, 62, 22),
    (136, 50, 30),
    (170, 40, 16),
    (190, 66, 26),
    (220, 44, 20),
    (244, 58, 30),
]


def make_city() -> Image.Image:
    img = Image.new("RGBA", (288, 84), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    for x, height, width in CITY_BUILDINGS:
        d.rectangle([x, 84 - height, x + width - 1, 83], fill="#9ad2ca")
    d.rectangle([86, 84 - 46, 89, 84 - 39], fill="#87c3ba")
    d.rectangle([198, 84 - 54, 200, 84 - 41], fill="#87c3ba")
    d.rectangle([140, 84 - 58, 145, 84 - 51], fill="#87c3ba")
    return img


def main() -> None:
    os.makedirs(OUT, exist_ok=True)

    for index, frame in enumerate(BIRD_FRAMES):
        render_bird(frame, BIRD_SCALE).save(os.path.join(OUT, f"bird-{index}.png"))

    make_pipe_body().save(os.path.join(OUT, "pipe-body.png"))
    make_pipe_cap().save(os.path.join(OUT, "pipe-cap.png"))
    make_ground().save(os.path.join(OUT, "ground.png"))
    make_clouds(0).save(os.path.join(OUT, "clouds-far.png"))
    make_clouds(1).save(os.path.join(OUT, "clouds-near.png"))
    make_sky().save(os.path.join(OUT, "sky.png"))
    make_city().save(os.path.join(OUT, "city.png"))

    print("assets written to", OUT)


if __name__ == "__main__":
    main()
