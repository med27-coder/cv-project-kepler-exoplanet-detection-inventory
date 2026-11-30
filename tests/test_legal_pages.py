"""The legal drafts' pages (scripts/accounts/build_legal.py; branch cloud-prototype): escaped, no scripts, up to date."""

import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('build_legal', ROOT / 'scripts' / 'accounts' / 'build_legal.py')
assert spec and spec.loader
build_legal = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build_legal)


def test_text_is_escaped_and_only_safe_links_survive():
    html = build_legal.page('# T\n\nA <script>x</script> & [ok](https://example.com/a) [bad](javascript:alert(1))'
                            ' [local](PRIVACY.md) **b** *i* `c`\n')
    assert '<script>' not in html and '&lt;script&gt;' in html and '&amp;' in html
    assert '<a href="https://example.com/a" target="_blank" rel="noopener noreferrer">ok</a>' in html
    assert 'javascript:' not in html.replace('[bad]', '') and '>bad<' not in html
    assert '<a href="privacy.html">local</a>' in html
    assert '<b>b</b>' in html and '<i>i</i>' in html and '<code>c</code>' in html
    assert "default-src 'none'" in html and '<script' not in html


def test_tables_and_lists_render():
    html = build_legal.page('# T\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\n- one\n  more\n- two\n')
    assert '<th>A</th>' in html and '<td>2</td>' in html
    assert '<li>one more</li><li>two</li>' in html


def test_pages_are_up_to_date_and_name_their_sources():
    for src, out in build_legal.PAGES.items():
        md = (ROOT / 'docs' / 'legal' / src).read_text(encoding='utf-8')
        assert (ROOT / 'web' / 'legal' / out).read_text(encoding='utf-8') == build_legal.page(md), out
        assert 'basecamp/policies' in md and 'CC BY 4.0' in md     # the template's licence asks for credit
        assert '[DECISION' in md                                    # still a draft: decisions are marked, not invented
