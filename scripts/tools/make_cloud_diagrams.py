"""Draw the cloud demo's two diagrams as SVG (docs/cloud-demo/), and PNG copies for slides.

    .venv\\Scripts\\python scripts\\tools\\make_cloud_diagrams.py

network.svg     the AWS layout: VPC, subnets, gateways, security groups, the two servers and every allowed path
boundaries.svg  the security boundaries a request crosses, and where each kind of data lives, by its sensitivity
                level (the matrix in docs/plans/ACCOUNTS_AND_ACCESS.md section 12)

Both are drawn from deploy/aws/ as it stands (addresses, ports, the allowlist); change them together.
The PNGs are rendered by Playwright's Chromium (skipped if it is not installed).
"""

from __future__ import annotations

from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'docs' / 'cloud-demo'
FONT = "font-family='Segoe UI, Helvetica, Arial, sans-serif'"
INK, MUTED = '#1f2937', '#4b5563'
LEVELS = {   # the project's own sensitivity levels (ACCOUNTS_AND_ACCESS section 12)
    'Public': ('#dcfce7', '#15803d', 'anyone may read it'),
    'Low': ('#dbeafe', '#1d4ed8', 'its player; name may show'),
    'Medium': ('#fef9c3', '#a16207', 'its player only'),
    'High': ('#ffedd5', '#c2410c', 'never logged or exported'),
    'Secret': ('#fee2e2', '#b91c1c', 'owner only'),
}


class Svg:
    def __init__(self, w: int, h: int, label: str):
        self.w, self.h = w, h
        self.parts: list[str] = []
        self.label = label

    def add(self, s: str) -> None:
        self.parts.append(s)

    def rect(self, x, y, w, h, fill='none', stroke=INK, dash=False, rx=6, sw=1.5):
        d = " stroke-dasharray='6 4'" if dash else ''
        self.add(f"<rect x='{x}' y='{y}' width='{w}' height='{h}' rx='{rx}' fill='{fill}' stroke='{stroke}' "
                 f"stroke-width='{sw}'{d}/>")

    def text(self, x, y, s, size=12, weight='normal', color=INK, anchor='start'):
        self.add(f"<text x='{x}' y='{y}' font-size='{size}' font-weight='{weight}' fill='{color}' "
                 f"text-anchor='{anchor}' stroke='#ffffff' stroke-width='3' paint-order='stroke' "
                 f"{FONT}>{escape(s)}</text>")

    def box(self, x, y, w, h, title, lines=(), fill='#ffffff', stroke=INK, dash=False, size=12):
        self.rect(x, y, w, h, fill, stroke, dash)
        self.text(x + 10, y + 19, title, 13, 'bold')
        for i, line in enumerate(lines):
            self.text(x + 10, y + 37 + i * 16, line, size, color=MUTED)

    def arrow(self, pts, label='', at=None, dash=False, color=INK, anchor='start'):
        d = " stroke-dasharray='6 4'" if dash else ''
        mark = 'arrowd' if dash else 'arrow'
        path = ' '.join(f'{x},{y}' for x, y in pts)
        self.add(f"<polyline points='{path}' fill='none' stroke='{color}' stroke-width='1.6'{d} "
                 f"marker-end='url(#{mark})'/>")
        if label:
            lx, ly = at or pts[0]
            self.text(lx, ly, label, 12, 'normal', color, anchor)

    def render(self) -> str:
        defs = ("<defs>"
                f"<marker id='arrow' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' "
                f"orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10 z' fill='{INK}'/></marker>"
                f"<marker id='arrowd' viewBox='0 0 10 10' refX='9' refY='5' markerWidth='7' markerHeight='7' "
                f"orient='auto-start-reverse'><path d='M0,0 L10,5 L0,10 z' fill='{MUTED}'/></marker>"
                "</defs>")
        return (f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {self.w} {self.h}' width='{self.w}' "
                f"height='{self.h}' role='img' aria-label='{escape(self.label)}'>{defs}"
                f"<rect width='{self.w}' height='{self.h}' fill='#ffffff'/>" + ''.join(self.parts) + '</svg>\n')


def network() -> str:
    s = Svg(1240, 800, 'The class demo on AWS: visitors reach only the edge server in the public subnet over HTTPS; '
                       'the backend sits in a private subnet with no public address and accepts only the edge.')
    s.text(24, 36, 'Kepler Star Map class demo: the network on AWS', 20, 'bold')
    s.text(24, 58, 'Everything inside the region box is built by deploy/aws/terraform; solid arrows are the only '
                   'ways in, dashed arrows go out only.', 13, color=MUTED)

    # the internet side
    s.text(24, 92, 'INTERNET', 12, 'bold', MUTED)
    s.box(24, 104, 220, 62, "Visitors' browsers", ['1. HTTPS 443, anyone'])
    s.box(24, 214, 220, 78, 'DuckDNS', ['NAME.duckdns.org -> Elastic IP', 'the edge updates it (outbound)'])
    s.box(24, 324, 220, 78, "Let's Encrypt", ['issues the TLS certificate', 'checks the name on port 80'])
    s.box(24, 640, 220, 78, "Owner's laptop", ['4. SSH 22: the one /32 allowed', 'SSH key never leaves it'])

    # the region and the VPC
    s.rect(300, 80, 916, 700, '#fafafa', MUTED, dash=True)
    s.text(316, 102, 'AWS region us-east-1 (one availability zone)', 12, 'bold', MUTED)
    s.rect(352, 116, 846, 556, '#ffffff', INK, sw=2)
    s.text(368, 138, 'VPC 10.20.0.0/16', 14, 'bold')

    s.rect(380, 150, 790, 226, '#f0fdf4', '#15803d')
    s.text(394, 172, 'Public subnet 10.20.1.0/24  ·  network ACL: 80, 443 from anyone; 22 from the admin /32', 12,
           'bold', '#15803d')
    s.rect(400, 184, 470, 176, 'none', '#15803d', dash=True)
    s.text(410, 202, 'security group "edge"', 11, 'normal', '#15803d')
    s.box(418, 210, 436, 136, 'Edge server  10.20.1.10  +  Elastic IP',
          ['nginx: HTTPS 443 (TLS 1.2/1.3, HSTS); port 80 redirects',
           'allowlist: the 6 account paths + 6 database calls the page uses',
           'rate limits per visitor; security headers; static site',
           'ufw, fail2ban, key-only SSH: the jump host to the backend',
           'no AWS permissions (no IAM role); IMDSv2 only'])
    s.box(900, 196, 250, 94, 'NAT gateway', ['outbound only: updates, images', 'switched off after setup:',
                                             'the backend then has no way out'])

    s.rect(380, 402, 790, 254, '#eff6ff', '#1d4ed8')
    s.text(394, 424, 'Private subnet 10.20.2.0/24  ·  network ACL: 8000 and 22 from the public subnet only  ·  '
                     'no public addresses', 12, 'bold', '#1d4ed8')
    s.rect(400, 436, 750, 206, 'none', '#1d4ed8', dash=True)
    s.text(410, 454, 'security group "backend": reachable from the edge group only', 11, 'normal', '#1d4ed8')
    s.rect(418, 462, 714, 166, '#ffffff', INK)
    s.text(430, 482, 'Backend server  10.20.2.10  (Docker; ufw, fail2ban; no IAM role)', 13, 'bold')
    s.box(432, 540, 130, 62, 'Gateway :8000', ['bound to 10.20.2.10'], '#f8fafc')
    s.box(600, 512, 150, 44, 'Auth :9999', [], '#f8fafc')
    s.text(610, 548, 'sign-up, sign-in, tokens', 11, color=MUTED)
    s.box(600, 568, 150, 44, 'PostgREST :3000', [], '#f8fafc')
    s.text(610, 604, 'the 6 database calls', 11, color=MUTED)
    s.box(790, 540, 150, 62, 'Postgres :5432', ['row-level security'], '#f8fafc')
    s.box(970, 512, 150, 62, 'Mailpit :8025', ['demo inbox, loopback', 'only (SSH tunnel)'], '#f8fafc')
    s.arrow([(562, 560), (600, 534)])
    s.arrow([(562, 582), (600, 590)])
    s.arrow([(750, 534), (790, 560)])
    s.arrow([(750, 590), (790, 582)])
    s.arrow([(675, 512), (675, 500), (1045, 500), (1045, 512)], 'emails (SMTP)', (850, 494))

    # the doors
    s.box(316, 246, 72, 52, 'IGW', ['gateway'], '#ffffff')
    s.arrow([(244, 135), (272, 135), (272, 262), (316, 262)])
    s.arrow([(388, 270), (418, 270)])
    s.arrow([(244, 679), (286, 679), (286, 286), (316, 286)])
    s.arrow([(497, 346), (497, 540)], '2. port 8000: allowlisted paths only', (505, 392))
    s.arrow([(760, 346), (760, 462)], '3. SSH jump', (768, 392))
    s.arrow([(1025, 462), (1025, 290)], 'outbound only', (1033, 392), dash=True, color=MUTED)

    # evidence and guard rails
    s.box(352, 694, 380, 62, 'CloudWatch: VPC flow logs (7 days)', ['every accepted and rejected connection'])
    s.arrow([(540, 672), (540, 694)], dash=True, color=MUTED)
    s.box(760, 694, 300, 62, 'AWS Budgets: spending alarm', ['emails at 50% spent, 100% forecast'])
    return s.render()


def boundaries() -> str:
    s = Svg(1240, 760, 'The security boundaries a request crosses, and where each kind of data lives by sensitivity '
                       'level: secrets stay with the owner and on the servers, never on the page.')
    s.text(24, 36, 'Kepler Star Map class demo: security boundaries and data classification', 20, 'bold')
    s.text(24, 58, 'Each column is a zone; a request crosses B1, B2 and B3 in turn. Cards are coloured by the '
                   "project's sensitivity levels.", 13, color=MUTED)

    x0, y0 = 24, 80
    for i, (name, (fill, stroke, rule)) in enumerate(LEVELS.items()):
        x = x0 + i * 240
        s.rect(x, y0, 228, 34, fill, stroke)
        s.text(x + 10, y0 + 22, f'{name}: {rule}', 12, 'bold', stroke)

    zones = [
        ("Player's browser (internet)", [('Star map, knowledge, site files', 'Public'),
                                         ('anon key (public by design)', 'Public'),
                                         ('game progress (localStorage)', 'Low'),
                                         ('refresh token (remember me)', 'High')]),
        ('Public subnet: edge server', [('site files', 'Public'),
                                        ('access logs: IP, path (14 days)', 'Medium'),
                                        ('TLS private key', 'Secret'),
                                        ('DuckDNS token (root only)', 'Secret')]),
        ('Private subnet: backend', [('requests carrying a JWT', 'High'),
                                     ('demo inbox: verify/reset links', 'High'),
                                     ('JWT secret (Auth, PostgREST)', 'Secret'),
                                     ('database password (.env, root only)', 'Secret')]),
        ('Database (Postgres)', [('explorer name, finds, settings', 'Low'),
                                 ("predictions, Captain's Log", 'Medium'),
                                 ('email, bcrypt hash, tokens (auth)', 'High'),
                                 ('audit log: sign-in times', 'Medium')]),
    ]
    zx, zy, zw, zh, gap = 24, 140, 262, 330, 50
    for i, (title, cards) in enumerate(zones):
        x = zx + i * (zw + gap)
        s.rect(x, zy, zw, zh, '#f9fafb', INK)
        s.text(x + 12, zy + 24, title, 13, 'bold')
        for j, (label, level) in enumerate(cards):
            fill, stroke, _ = LEVELS[level]
            cy = zy + 44 + j * 68
            s.rect(x + 12, cy, zw - 24, 56, fill, stroke)
            s.text(x + 22, cy + 22, label, 12, 'bold', INK)
            s.text(x + 22, cy + 42, level.upper(), 11, 'bold', stroke)
        if i < len(zones) - 1:
            bx = x + zw + gap / 2
            s.add(f"<line x1='{bx}' y1='{zy - 6}' x2='{bx}' y2='{zy + zh + 6}' stroke='#b91c1c' stroke-width='4'/>")
            s.text(bx, zy - 12, f'B{i + 1}', 13, 'bold', '#b91c1c', 'middle')
            s.arrow([(x + zw + 4, zy + zh / 2), (x + zw + gap - 4, zy + zh / 2)])

    rows = [
        ('B1  internet -> edge', ('HTTPS only (TLS 1.2/1.3, HSTS); security group and NACL allow 80/443; nginx allowlist '
                                 'of 12 paths, everything else 404; rate limits; headers')),
        ('B2  edge -> backend', ('private subnet, no public IP; security group allows only the edge group on 8000 and '
                                '22; NACL allows only the public subnet; ufw')),
        ('B3  API -> data', ('every call checked as a signed JWT (Auth issues it); row-level security: a player reads '
                            'and writes only their own rows; schema listing off')),
        ('B4  owner -> servers', ('SSH keys only, from one /32 address, through the edge as jump host; fail2ban; '
                                 'secrets kept in .secrets/ on the laptop, never on the page')),
    ]
    ty = zy + zh + 36
    s.text(24, ty, 'What enforces each boundary', 14, 'bold')
    for i, (head, body) in enumerate(rows):
        y = ty + 26 + i * 26
        s.text(24, y, head, 12, 'bold', '#b91c1c')
        s.text(200, y, body, 12, color=INK)
    s.rect(24, ty + 136, 1192, 62, LEVELS['Secret'][0], LEVELS['Secret'][1])
    s.text(36, ty + 160, "Owner's laptop (.secrets/, git-ignored): service-role key, database password, JWT secret, "
                         'SSH private key, DuckDNS token, backups', 12, 'bold')
    s.text(36, ty + 180, 'SECRET: never in git, chat, logs or the page; the page only ever gets the public anon key',
           11, 'bold', LEVELS['Secret'][1])
    return s.render()


def png(svg_path: Path) -> None:
    try:
        from playwright.sync_api import sync_playwright
    except ImportError:
        return
    with sync_playwright() as p:
        b = p.chromium.launch()
        page = b.new_page(device_scale_factor=2)
        page.goto(svg_path.as_uri())
        page.locator('svg').screenshot(path=str(svg_path.with_suffix('.png')))
        b.close()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, draw in (('network', network), ('boundaries', boundaries)):
        path = OUT / f'{name}.svg'
        path.write_text(draw(), encoding='utf-8', newline='\n')
        png(path)
        print(f'Wrote {path.relative_to(ROOT)} and its PNG')


if __name__ == '__main__':
    main()
