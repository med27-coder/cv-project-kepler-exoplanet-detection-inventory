"""Turn the legal drafts in docs/legal/ into static pages in web/legal/ (branch cloud-prototype; drafts for review).

    .venv\\Scripts\\python scripts\\accounts\\build_legal.py          # after editing docs/legal/*.md (then --check)

The sign-up dialog (web/src/49j-cloud.js) links to these pages. Only the small part of Markdown the drafts use is
understood (headings, paragraphs, lists, tables, bold, italics, code, links, rules); every character of text is
HTML-escaped first, and the pages carry a strict security policy with no scripts at all.
"""

import argparse
import html
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PAGES = {'PRIVACY.md': 'privacy.html', 'ACCOUNT_TERMS.md': 'account-terms.html'}
CSP = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'"


def inline(text: str) -> str:
    out = html.escape(text, quote=True)
    out = re.sub(r'`([^`]+)`', r'<code>\1</code>', out)
    out = re.sub(r'\*\*([^*]+)\*\*', r'<b>\1</b>', out)
    out = re.sub(r'(?<![*\w])\*([^*]+)\*(?!\w)', r'<i>\1</i>', out)

    def link(m: re.Match) -> str:
        label, url = m.group(1), html.unescape(m.group(2))
        url = PAGES.get(url, url)
        if not re.match(r'^(https://[\w.-]+/[\w./%#?=&~-]*|[\w-]+\.html)$', url):
            return label   # anything else stays plain text
        external = url.startswith('https://')
        rel = ' target="_blank" rel="noopener noreferrer"' if external else ''
        return f'<a href="{html.escape(url, quote=True)}"{rel}>{label}</a>'
    return re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', link, out)


def render(md: str) -> tuple[str, str]:
    lines, body, title, i = md.splitlines(), [], 'Kepler Star Map', 0
    while i < len(lines):
        line = lines[i]
        if not line.strip():
            i += 1
        elif m := re.match(r'^(#{1,3}) (.+)$', line):
            level = len(m.group(1))
            if level == 1:
                title = m.group(2)
            body.append(f'<h{level}>{inline(m.group(2))}</h{level}>')
            i += 1
        elif line.strip() == '---':
            body.append('<hr>')
            i += 1
        elif line.startswith('|'):
            rows = []
            while i < len(lines) and lines[i].startswith('|'):
                if not re.match(r'^\|[\s|:-]+\|$', lines[i]):
                    rows.append([c.strip() for c in lines[i].strip('|').split('|')])
                i += 1
            head, *rest = rows
            body.append('<table><thead><tr>' + ''.join(f'<th>{inline(c)}</th>' for c in head) + '</tr></thead><tbody>'
                        + ''.join('<tr>' + ''.join(f'<td>{inline(c)}</td>' for c in r) + '</tr>' for r in rest)
                        + '</tbody></table>')
        elif line.startswith('- '):
            items = []
            while i < len(lines) and (lines[i].startswith('- ') or lines[i].startswith('  ')):
                if lines[i].startswith('- '):
                    items.append(lines[i][2:])
                else:
                    items[-1] += ' ' + lines[i].strip()
                i += 1
            body.append('<ul>' + ''.join(f'<li>{inline(x)}</li>' for x in items) + '</ul>')
        else:
            para = []
            while i < len(lines) and lines[i].strip() and not re.match(r'^(#|- |\||---)', lines[i]):
                para.append(lines[i].strip())
                i += 1
            body.append(f'<p>{inline(" ".join(para))}</p>')
    return title, '\n'.join(body)


def page(md: str) -> str:
    title, body = render(md)
    return ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
            f'<meta http-equiv="Content-Security-Policy" content="{CSP}">\n'
            '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
            '<meta name="referrer" content="no-referrer">\n'
            f'<title>{html.escape(title)} - Kepler Star Map</title>\n<link rel="stylesheet" href="legal.css">\n'
            f'</head>\n<body>\n<main>\n{body}\n<p class="back"><a href="../index.html?cloud">Back to the star map</a></p>\n'
            '</main>\n</body>\n</html>\n')


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--check', action='store_true', help='fail if a page is out of date')
    args = ap.parse_args()
    stale = []
    for src, out in PAGES.items():
        text = page((ROOT / 'docs' / 'legal' / src).read_text(encoding='utf-8'))
        target = ROOT / 'web' / 'legal' / out
        if args.check:
            if not target.exists() or target.read_text(encoding='utf-8') != text:
                stale.append(out)
        else:
            target.parent.mkdir(exist_ok=True)
            target.write_text(text, encoding='utf-8', newline='\n')
            print(f'Wrote web/legal/{out}')
    if stale:
        sys.exit(f'Out of date (run build_legal.py): {", ".join(stale)}')


if __name__ == '__main__':
    main()
