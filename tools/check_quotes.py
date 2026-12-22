"""Check that each « quote » of a fiche appears word for word in one of its cited sources.

Run by hand: python -m tools.check_quotes <fiche-id> [...]
Pages are downloaded once into .cache/sources/ (delete a file there to fetch it again).
"""

import io
import re
import sys
import time
import unicodedata
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse

from pypdf import PdfReader

from tools.check_links import DELAY_SECONDS, SSL_CONTEXT, USER_AGENT
from tools.content import CONTENT_DIR, load_json

CACHE = CONTENT_DIR.parent / ".cache" / "sources"
BADGES = {"programme 2027", "projet du parti", "déclaration", "ancien programme"}  # names of the app's badges, quoted but from no source
MIN_LENGTH = 400  # a page with less text than this is a shell filled by JavaScript, or a refusal


class _Text(HTMLParser):
    """Visible text of a page. Inline tags add nothing, so « Croire <em>en</em> nous » stays one sentence."""

    BLOCKS = {"p", "div", "li", "br", "h1", "h2", "h3", "h4", "td", "th", "tr", "section", "article", "blockquote"}
    HIDDEN = {"script", "style", "noscript", "template"}

    def __init__(self) -> None:
        super().__init__()
        self.parts: list[str] = []
        self.hidden = 0

    def handle_starttag(self, tag, attrs):
        self.hidden += tag in self.HIDDEN
        if tag in self.BLOCKS:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        self.hidden -= tag in self.HIDDEN and self.hidden > 0
        if tag in self.BLOCKS:
            self.parts.append(" ")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def html_text(html: str) -> str:
    parser = _Text()
    parser.feed(html)
    return "".join(parser.parts)


def normalize(text: str) -> str:
    """Ignore what a transcription may change without altering a quote: typographic signs, spacing, case, line-end hyphens."""
    text = unicodedata.normalize("NFC", text)
    text = re.sub(r"(?<=\w)-\n(?=\w)", "", text)
    text = text.translate(str.maketrans({"’": "'", "‘": "'", "–": "-", "—": "-", "−": "-", "œ": "oe", "…": "...", "\u00ad": ""}))
    text = re.sub(r"[«»\"“”]", "", text)
    text = re.sub(r"\s+", " ", text)
    return re.sub(r" (?=[,.;:!?%])", "", text).strip().lower()


def quotes(text: str) -> list[str]:
    return re.findall(r"«\s*(.*?)\s*»", text)


def found(quote: str, sources: list[str]) -> bool:
    """True when every part of the quote, split at « (…) », « … » and [insertions], is in one of the normalized sources."""
    parts = [normalize(p).strip(" .,;") for p in re.split(r"\(\s*(?:\.\.\.|…|sic)\s*\)|\[[^\]]*\]|\.\.\.|…", quote)]
    return all(any(p in s for s in sources) for p in parts if p)


def cited(node, path=""):
    """Yield (path, object) for every object that carries its own `sources` list."""
    if isinstance(node, dict):
        if isinstance(node.get("sources"), list):
            yield path, node
        for key, value in node.items():
            yield from cited(value, f"{path}/{key}")
    elif isinstance(node, list):
        for i, value in enumerate(node):
            yield from cited(value, f"{path}[{i}]")


def source_text(url: str) -> str | None:
    """Normalized text of a page or PDF, from the cache when it is there; None when the site refuses the script."""
    cache = CACHE / f"{sha256(url.encode()).hexdigest()[:24]}.txt"
    if cache.exists():
        return cache.read_text(encoding="utf-8")
    try:
        request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "fr"})
        with urllib.request.urlopen(request, timeout=40, context=SSL_CONTEXT) as response:
            data, charset = response.read(), response.headers.get_content_charset() or "utf-8"
        if data.startswith(b"%PDF"):
            text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages)
        else:
            text = html_text(data.decode(charset, errors="replace"))
    except Exception as error:  # a page that cannot be read is reported, never fatal
        print(f"illisible\t{url}\t{error}", flush=True)
        return None
    text = normalize(text)
    if len(text) < MIN_LENGTH:
        print(f"illisible\t{url}\tpage sans texte", flush=True)
        return None
    CACHE.mkdir(parents=True, exist_ok=True)
    cache.write_text(text, encoding="utf-8")
    return text


def fetch_host(items: list[tuple[str, str]]) -> dict[str, str | None]:
    texts = {}
    for i, (sid, url) in enumerate(items):
        if i:
            time.sleep(DELAY_SECONDS)
        texts[sid] = source_text(url)
    return texts


def check(path: Path) -> int:
    doc = load_json(path)
    by_host: dict[str, list[tuple[str, str]]] = {}
    for sid, source in doc["sources"].items():
        by_host.setdefault(urlparse(source["url"]).netloc, []).append((sid, source["url"]))
    texts: dict[str, str | None] = {}
    with ThreadPoolExecutor(max_workers=12) as pool:
        for part in pool.map(fetch_host, by_host.values()):
            texts |= part

    ok = missing = unreadable = 0
    for where, node in cited({k: v for k, v in doc.items() if k != "sources"}):
        readable = [texts[s] for s in node["sources"] if texts[s]]
        for key, value in node.items():
            for quote in quotes(value) if isinstance(value, str) else []:
                if normalize(quote) in BADGES:
                    continue
                if found(quote, readable):
                    ok += 1
                elif len(readable) < len(node["sources"]):
                    unreadable += 1
                else:
                    missing += 1
                    print(f"introuvable\t{where}/{key}\t« {quote} »\t{', '.join(node['sources'])}")
    print(f"{path.stem} : {ok} citations retrouvées, {missing} introuvables, {unreadable} à vérifier à la main (source illisible)")
    return missing


def main() -> int:
    if len(sys.argv) < 2:
        sys.exit("usage : python -m tools.check_quotes <fiche-id> [...]")
    return 1 if sum(check(CONTENT_DIR / "candidatures" / f"{fid}.json") for fid in sys.argv[1:]) else 0


if __name__ == "__main__":
    sys.exit(main())
