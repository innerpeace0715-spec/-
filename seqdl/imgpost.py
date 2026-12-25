#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
imgpost - 받은 이미지 후처리 도구

세로로 긴 이미지(웹툰 형태) 묶음을 보기 좋게 가공한다.

  pdf     회차 폴더 -> 회차별 PDF (또는 전체 한 권)
  stitch  여러 장을 세로로 이어붙여 한 장으로
  split   너무 긴 이미지를 일정 높이로 분할 (여백 지점을 찾아 자름)

사용 예:
  python imgpost.py pdf    ./download -o ./pdf
  python imgpost.py stitch ./download -o ./stitched --width 800
  python imgpost.py split  ./stitched -o ./split --max-height 2000
"""

import argparse
import re
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    sys.exit("Pillow 가 필요합니다.  pip install pillow")

# 거대한 세로 이미지를 폭탄으로 오인해 거부하는 것을 막는다
Image.MAX_IMAGE_PIXELS = None

EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif"}


def natural_key(p: Path):
    """'10.jpg' 가 '2.jpg' 뒤에 오도록 숫자를 숫자로 비교한다."""
    return [int(t) if t.isdigit() else t.lower()
            for t in re.split(r"(\d+)", p.name)]


def find_images(d: Path):
    return sorted((f for f in d.iterdir()
                   if f.is_file() and f.suffix.lower() in EXTS),
                  key=natural_key)


def find_groups(root: Path):
    """하위 폴더가 있으면 폴더별로, 없으면 root 자체를 하나의 묶음으로."""
    subs = sorted((d for d in root.iterdir() if d.is_dir()), key=natural_key)
    groups = [(d.name, find_images(d)) for d in subs]
    groups = [(n, f) for n, f in groups if f]
    if groups:
        return groups
    imgs = find_images(root)
    return [(root.name, imgs)] if imgs else []


def load_rgb(path: Path, width: int | None):
    im = Image.open(path)
    # 투명 배경은 흰색으로 평탄화한다 (PDF/JPEG는 알파를 못 쓴다)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
        im = Image.alpha_composite(bg, im)
    im = im.convert("RGB")
    if width and im.width != width:
        h = max(1, round(im.height * width / im.width))
        im = im.resize((width, h), Image.LANCZOS)
    return im


def human(n: float) -> str:
    for u in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f}{u}"
        n /= 1024
    return f"{n:.1f}TB"


# ---------------------------------------------------------------- pdf
def cmd_pdf(args):
    root = Path(args.src).expanduser()
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)
    groups = find_groups(root)
    if not groups:
        sys.exit(f"이미지를 찾지 못했습니다: {root}")

    def make(name, files):
        pages = []
        for f in files:
            im = load_rgb(f, args.width)
            if args.gray:
                im = im.convert("L")
            pages.append(im)
        dest = out / f"{name}.pdf"
        pages[0].save(dest, "PDF", save_all=True, append_images=pages[1:],
                      resolution=args.dpi)
        for im in pages:
            im.close()
        print(f"  {dest.name}  ({len(files)}장, {human(dest.stat().st_size)})")

    if args.single:
        allf = [f for _, files in groups for f in files]
        print(f"전체 {len(allf)}장을 한 권으로 묶는 중...")
        make(args.name or root.name, allf)
    else:
        print(f"{len(groups)}개 묶음 -> PDF")
        for name, files in groups:
            make(name, files)
    print(f"저장 위치: {out.resolve()}")


# ------------------------------------------------------------- stitch
def cmd_stitch(args):
    root = Path(args.src).expanduser()
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)
    groups = find_groups(root)
    if not groups:
        sys.exit(f"이미지를 찾지 못했습니다: {root}")

    print(f"{len(groups)}개 묶음 -> 세로 병합")
    for name, files in groups:
        ims = [load_rgb(f, args.width) for f in files]
        w = args.width or max(i.width for i in ims)
        # 폭이 제각각이면 가장 넓은 폭에 맞춰 가운데 정렬한다
        total_h = sum(i.height for i in ims) + args.gap * (len(ims) - 1)
        canvas = Image.new("RGB", (w, total_h), args.bg)
        y = 0
        for i in ims:
            canvas.paste(i, ((w - i.width) // 2, y))
            y += i.height + args.gap
            i.close()

        if args.format == "png":
            dest = out / f"{name}.png"
            canvas.save(dest, "PNG", optimize=True)
        else:
            dest = out / f"{name}.jpg"
            canvas.save(dest, "JPEG", quality=args.quality, optimize=True,
                        progressive=True)
        print(f"  {dest.name}  {w}x{total_h}  ({len(files)}장 병합, "
              f"{human(dest.stat().st_size)})")
        canvas.close()
    print(f"저장 위치: {out.resolve()}")


# -------------------------------------------------------------- split
def good_cut(im: Image.Image, target: int, search: int, tol: int = 8) -> int:
    """target 부근에서 가장 단조로운 가로줄을 찾아 자를 위치로 쓴다.

    내용이 꽉 찬 곳을 피해 여백(말풍선 사이, 컷 경계)에서 자르기 위함.
    기본 범위에 쓸 만한 여백이 없으면 범위를 단계적으로 넓힌다.
    """
    gray = im.convert("L")
    px = gray.load()
    w = gray.width
    step = max(1, w // 64)          # 가로로 듬성듬성 표본 추출 (속도)
    xs = range(0, w, step)

    overall_best, overall_score = target, None
    for mult in (1, 2, 4, 8):       # 못 찾으면 범위를 넓혀 재탐색
        lo = max(1, target - search * mult)
        hi = min(im.height - 1, target + search * mult)
        if hi <= lo:
            break
        for y in range(lo, hi):
            vals = [px[x, y] for x in xs]
            score = max(vals) - min(vals)
            if overall_score is None or score < overall_score:
                overall_score, overall_best = score, y
            if score <= tol:        # 충분히 균일한 여백을 찾았으면 종료
                return y
    return overall_best


def cmd_split(args):
    root = Path(args.src).expanduser()
    out = Path(args.out).expanduser()
    out.mkdir(parents=True, exist_ok=True)

    files = find_images(root) if root.is_dir() else [root]
    if not files:
        sys.exit(f"이미지를 찾지 못했습니다: {root}")

    for f in files:
        im = load_rgb(f, args.width)
        if im.height <= args.max_height:
            print(f"  {f.name}: 분할 불필요 (높이 {im.height})")
            im.close()
            continue
        stem = f.stem
        y, idx = 0, 1
        while y < im.height:
            target = y + args.max_height
            if target >= im.height:
                cut = im.height
            else:
                cut = (good_cut(im, target, args.search, args.tol)
                       if args.smart else target)
                cut = max(cut, y + args.max_height // 2)  # 너무 얇은 조각 방지
            piece = im.crop((0, y, im.width, cut))
            dest = out / f"{stem}_{idx:03d}.jpg"
            piece.save(dest, "JPEG", quality=args.quality, optimize=True)
            piece.close()
            y, idx = cut, idx + 1
        print(f"  {f.name}: {idx - 1}조각으로 분할 (높이 {im.height})")
        im.close()
    print(f"저장 위치: {out.resolve()}")


def main():
    ap = argparse.ArgumentParser(
        description="받은 이미지 후처리 (PDF 변환 / 세로 병합 / 분할)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("pdf", help="회차별 PDF로 묶기")
    p.add_argument("src", help="이미지 폴더 (하위 폴더=회차)")
    p.add_argument("-o", "--out", default="pdf", help="저장 폴더")
    p.add_argument("--width", type=int, help="가로 폭 통일 (px)")
    p.add_argument("--single", action="store_true", help="전체를 한 권으로")
    p.add_argument("--name", help="--single 일 때 파일 이름")
    p.add_argument("--gray", action="store_true", help="흑백 변환 (용량 절감)")
    p.add_argument("--dpi", type=int, default=96, help="PDF 해상도 표기")
    p.set_defaults(func=cmd_pdf)

    p = sub.add_parser("stitch", help="세로로 이어붙이기")
    p.add_argument("src", help="이미지 폴더 (하위 폴더=회차)")
    p.add_argument("-o", "--out", default="stitched", help="저장 폴더")
    p.add_argument("--width", type=int, help="가로 폭 통일 (px)")
    p.add_argument("--gap", type=int, default=0, help="이미지 사이 간격 (px)")
    p.add_argument("--bg", default="#ffffff", help="여백 색")
    p.add_argument("--format", choices=["jpg", "png"], default="jpg")
    p.add_argument("--quality", type=int, default=90, help="JPEG 품질")
    p.set_defaults(func=cmd_stitch)

    p = sub.add_parser("split", help="긴 이미지를 분할")
    p.add_argument("src", help="이미지 파일 또는 폴더")
    p.add_argument("-o", "--out", default="split", help="저장 폴더")
    p.add_argument("--max-height", type=int, default=2000, help="조각 최대 높이")
    p.add_argument("--width", type=int, help="가로 폭 통일 (px)")
    p.add_argument("--search", type=int, default=120,
                   help="자를 위치를 찾을 탐색 범위 (px)")
    p.add_argument("--no-smart", dest="smart", action="store_false",
                   help="여백 탐색 없이 정확히 max-height 로 자름")
    p.add_argument("--tol", type=int, default=8,
                   help="여백으로 인정할 명암 편차 허용치 (낮을수록 엄격)")
    p.add_argument("--quality", type=int, default=90, help="JPEG 품질")
    p.set_defaults(func=cmd_split)

    args = ap.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
