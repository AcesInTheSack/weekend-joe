"""Build the App Store icon and launch images from Joe."""

from pathlib import Path

from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
joe = Image.open(root / "public/art/joe.png").convert("RGBA")
lawn = (47, 143, 70)
lighter = (61, 168, 86)

icon = Image.new("RGB", (1024, 1024), lawn)
draw = ImageDraw.Draw(icon)
draw.ellipse((80, 80, 944, 944), fill=lighter)
scale = 820 / max(joe.size)
fitted = joe.resize((int(joe.size[0] * scale), int(joe.size[1] * scale)), Image.Resampling.LANCZOS)
icon.paste(fitted, ((1024 - fitted.size[0]) // 2, (1024 - fitted.size[1]) // 2 + 20), fitted)
icon_path = root / "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png"
icon.save(icon_path, "PNG")

splash = Image.new("RGB", (2732, 2732), lawn)
hero = joe.resize((int(joe.size[0] * 1.6), int(joe.size[1] * 1.6)), Image.Resampling.LANCZOS)
splash.paste(hero, ((2732 - hero.size[0]) // 2, (2732 - hero.size[1]) // 2), hero)
splash_dir = root / "ios/App/App/Assets.xcassets/Splash.imageset"
for name in ("splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"):
    splash.save(splash_dir / name, "PNG")

print("icon and splash written")
