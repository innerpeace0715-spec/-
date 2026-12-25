#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
seqdl - URL 규칙형 순차 이미지 다운로더

URL이 .../ch{회차}/{쪽}.jpg 처럼 규칙적인 경우에 쓴다.
HTML 파싱 없이 번호를 순회하므로 가장 빠르고 안정적이다.

사용 예:
  python seqdl.py -u "https://example.com/comic/{ch:03d}/{p:03d}.jpg" -c 1-20
  python seqdl.py -u "https://example.com/{ch}/{p}.webp" -c 1,3,5-8 --ext jpg,png,webp
  python seqdl.py --config my.json

주의: 접근 권한이 있는 자료에만 사용할 것.
"""

import argparse
import json
import os
import random
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

DEFAULT_UA = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
              "AppleWebKit/537.36 (KHTML, like Gecko) "
              "Chrome/131.0.0.0 Safari/537.36")

# 이미지 파일 시그니처 (매직 넘버) -> 실제 확장자
MAGIC = [
    (b"\xff\xd8\xff", ".jpg"),
    (b"\x89PNG\r\n\x1a\n", ".png"),
    (b"GIF87a", ".gif"),
    (b"GIF89a", ".gif"),
    (b"BM", ".bmp"),
]


def sniff_ext(data: bytes, fallback: str) -> str:
    """내려받은 바이트의 실제 포맷을 확인한다. 확장자만 믿지 않는다."""
    for sig, ext in MAGIC:
        if data.startswith(sig):
            return ext
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return ".webp"
    if data[4:12] in (b"ftypavif", b"ftypavis"):
        return ".avif"
    return fallback


def parse_ranges(spec: str):
    """'1,3,5-8,12' -> [1,3,5,6,7,8,12]"""
    out = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        if "-" in part.lstrip("-"):
            a, _, b = part.partition("-")
            a, b = int(a), int(b)
            step = 1 if b >= a else -1
            out.extend(range(a, b + step, step))
        else:
            out.append(int(part))
    seen, uniq = set(), []
    for n in out:
        if n not in seen:
            seen.add(n)
            uniq.append(n)
    return uniq


def build_url(template: str, ch: int, p: int) -> str:
    """{ch}, {p} 및 {ch:03d} 형태의 제로패딩을 지원한다."""
    return template.format(ch=ch, p=p, chapter=ch, page=p)


def fetch(url: str, headers: dict, timeout: int, retries: int, backoff: float):
    """성공 시 (bytes, None), 실패 시 (None, 사유)."""
    last = "unknown"
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read(), None
        except urllib.error.HTTPError as e:
            last = f"HTTP {e.code}"
            # 404/403 은 재시도해도 의미 없다. 즉시 포기.
            if e.code in (403, 404, 410):
                return None, last
        except urllib.error.URLError as e:
            last = f"URLError {e.reason}"
        except Exception as e:  # noqa: BLE001
            last = f"{type(e).__name__}: {e}"
        if attempt < retries:
            time.sleep(backoff * (2 ** attempt))
    return None, last


def human(n: int) -> str:
    for unit in ("B", "KB", "MB", "GB"):
        if n < 1024:
            return f"{n:.1f}{unit}"
        n /= 1024
    return f"{n:.1f}TB"


def run(cfg):
    template = cfg["url"]
    if "{p" not in template and "{page" not in template:
        sys.exit("오류: URL 템플릿에 쪽 번호 자리 {p} 또는 {p:03d} 가 없습니다.")

    chapters = parse_ranges(cfg["chapters"]) if cfg.get("chapters") else [0]
    exts = [e if e.startswith(".") else "." + e
            for e in cfg.get("ext", "jpg").split(",")]

    headers = {"User-Agent": cfg.get("user_agent") or DEFAULT_UA}
    if cfg.get("referer"):
        headers["Referer"] = cfg["referer"]
    if cfg.get("cookie"):
        headers["Cookie"] = cfg["cookie"]
    headers["Accept"] = "image/avif,image/webp,image/*,*/*;q=0.8"

    outroot = Path(cfg.get("out", "download")).expanduser()
    outroot.mkdir(parents=True, exist_ok=True)

    start_p = int(cfg.get("page_start", 1))
    max_p = int(cfg.get("max_pages", 300))
    miss_limit = int(cfg.get("miss_limit", 3))
    delay = float(cfg.get("delay", 0.4))
    jitter = float(cfg.get("jitter", 0.3))
    timeout = int(cfg.get("timeout", 20))
    retries = int(cfg.get("retries", 3))
    min_bytes = int(cfg.get("min_bytes", 1024))
    dry = bool(cfg.get("dry_run"))

    total_files = total_bytes = 0
    report = []

    for ch in chapters:
        chdir = outroot / (f"{ch:04d}" if len(chapters) > 1 or cfg.get("chapters")
                           else ".")
        if not dry:
            chdir.mkdir(parents=True, exist_ok=True)

        got = skipped = 0
        misses = 0
        first_miss = None
        print(f"\n[회차 {ch}] {chdir}")

        for p in range(start_p, start_p + max_p):
            # 이미 받은 파일이 있으면 건너뛴다 (이어받기)
            existing = list(chdir.glob(f"{p:03d}.*")) if not dry else []
            if existing:
                skipped += 1
                misses = 0
                first_miss = None
                continue

            data = err = None
            used_ext = exts[0]
            for ext in exts:
                url = build_url(template, ch, p)
                url = re.sub(r"\.(jpe?g|png|webp|gif|avif|bmp)$", ext, url,
                             flags=re.I)
                if dry:
                    print(f"  (확인) {url}")
                    data, err = b"", None
                    break
                data, err = fetch(url, headers, timeout, retries,
                                  float(cfg.get("backoff", 0.8)))
                if data is not None:
                    used_ext = ext
                    break

            if data is None:
                if first_miss is None:
                    first_miss = p
                misses += 1
                if misses >= miss_limit:
                    print(f"  {first_miss:03d}쪽부터 {miss_limit}회 연속 실패 "
                          f"({err}) -> 회차 종료")
                    break
                continue

            if dry:
                got += 1
                misses = 0
                first_miss = None
                time.sleep(0.05)
                continue

            if len(data) < min_bytes:
                print(f"  {p:03d} 건너뜀: 파일이 너무 작음 ({len(data)}B) "
                      f"- 오류 페이지일 가능성")
                misses += 1
                if misses >= miss_limit:
                    break
                continue

            real_ext = sniff_ext(data, used_ext)
            dest = chdir / f"{p:03d}{real_ext}"
            tmp = dest.with_suffix(real_ext + ".part")
            tmp.write_bytes(data)
            tmp.rename(dest)  # 중단돼도 반쪽짜리 파일이 남지 않는다

            got += 1
            misses = 0
            first_miss = None
            total_files += 1
            total_bytes += len(data)
            print(f"  {dest.name}  {human(len(data))}")
            time.sleep(delay + random.uniform(0, jitter))

        report.append((ch, got, skipped))
        print(f"  -> 신규 {got}장, 기존 {skipped}장")

    print("\n" + "=" * 46)
    print(f"완료: {total_files}장, {human(total_bytes)}")
    for ch, got, skipped in report:
        if got == 0 and skipped == 0:
            print(f"  회차 {ch}: 받은 것 없음 (URL 규칙 확인 필요)")
    print(f"저장 위치: {outroot.resolve()}")


def main():
    ap = argparse.ArgumentParser(
        description="URL 규칙형 순차 이미지 다운로더",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="예) python seqdl.py -u 'https://site/c{ch:03d}/{p:03d}.jpg' "
               "-c 1-10 -o ./out")
    ap.add_argument("-u", "--url", help="URL 템플릿. {ch}, {p} 사용. "
                                        "제로패딩은 {p:03d}")
    ap.add_argument("-c", "--chapters", help="회차 지정. 예: 1-20 또는 1,3,5-8")
    ap.add_argument("-o", "--out", default="download", help="저장 폴더")
    ap.add_argument("--ext", default="jpg",
                    help="시도할 확장자. 예: jpg,png,webp")
    ap.add_argument("--page-start", type=int, default=1, help="시작 쪽 번호")
    ap.add_argument("--max-pages", type=int, default=300, help="회차당 최대 쪽수")
    ap.add_argument("--miss-limit", type=int, default=3,
                    help="연속 실패 몇 번이면 회차 종료")
    ap.add_argument("--delay", type=float, default=0.4, help="요청 간 대기(초)")
    ap.add_argument("--retries", type=int, default=3, help="실패 시 재시도 횟수")
    ap.add_argument("--jitter", type=float, default=0.3,
                    help="대기 시간에 더할 무작위 편차(초)")
    ap.add_argument("--backoff", type=float, default=0.8,
                    help="재시도 대기 배수(초)")
    ap.add_argument("--referer", help="Referer 헤더 (핫링크 차단 우회용)")
    ap.add_argument("--cookie", help="Cookie 헤더")
    ap.add_argument("--user-agent", help="User-Agent 헤더")
    ap.add_argument("--min-bytes", type=int, default=1024,
                    help="이보다 작은 파일은 오류로 간주")
    ap.add_argument("--dry-run", action="store_true",
                    help="실제로 받지 않고 URL만 출력")
    ap.add_argument("--config", help="JSON 설정파일 경로")
    args = ap.parse_args()

    cfg = {k: v for k, v in vars(args).items() if v is not None}
    if args.config:
        with open(args.config, encoding="utf-8") as f:
            cfg.update(json.load(f))
    if not cfg.get("url"):
        ap.error("URL 템플릿(-u) 또는 --config 가 필요합니다.")
    run(cfg)


if __name__ == "__main__":
    main()
