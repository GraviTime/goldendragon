"""Build both GitHub Pages and a portable HTML copy. Python 3.10+, no packages."""
import argparse
import base64
from datetime import date, timedelta
from functools import lru_cache
from hashlib import sha256
from html import escape
import json
from pathlib import Path
import re
import subprocess

ROOT = Path(__file__).resolve().parents[1]
CSS = ('fonts', 'main', 'guides', 'season', 'leadership', 'navigation', 'kingdom', 'reader', 'mobile',
       'catalog', 'resources', 'daily', 'alliance', 'vip', 'trials', 'honor', 'troops', 'drones')
JS = ('gear', 'calendar', 'navigation', 'language', 'effects', 'resources', 'troops', 'drones')
DAYS = 'Понедельник Вторник Среда Четверг Пятница Суббота Воскресенье'.split()
CLASSES = 'monday tuesday wednesday thursday friday weekend weekend'.split()
CURRENT = 'backup/index.html'
PREVIOUS = 'backup/previous.html'
MIME = {'.woff2':'font/woff2', '.webp':'image/webp', '.png':'image/png', '.jpg':'image/jpeg',
        '.jpeg':'image/jpeg', '.svg':'image/svg+xml'}


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def unique(pairs):
    obj = dict(pairs)
    if len(obj) != len(pairs):
        raise ValueError('Duplicate JSON keys')
    return obj


def load(path):
    return json.loads(read(path), object_pairs_hook=unique)


def inline_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<', r'\u003c')


def fill(text, values):
    return re.sub(r'{{([\w:-]+)}}', lambda m: values[m[1]], text)


def roster_html(names):
    if not 1 <= len(names) <= 20 or any(not n.strip() for n in names):
        raise ValueError('Check train passengers')
    columns = []
    for i in range(0, len(names), 10):
        items = ''.join(f'<li>{escape(n)}</li>' for n in names[i:i+10])
        columns.append(f'<ol start="{i+1}">{items}</ol>')
    return '\n'.join(columns)


def player(name, rank):
    if rank not in ['—','р1','р2','р3','р4','р5']:
        raise ValueError(f'Unexpected rank {rank}')
    kind = 'empty' if rank == '—' else 'r' + rank[-1]
    return (f'<td class="calendar-player">{escape(name)}</td>'
            f'<td><span class="rank-pill rank-{kind}">{rank}</span></td>')


def calendar(trains):
    rows = []
    start = date.fromisoformat(trains[0]['date'])
    for i, item in enumerate(trains):
        day = date.fromisoformat(item['date'])
        if day != start + timedelta(days=i):
            raise ValueError(f'Missing, duplicate or unordered train date near {day}')
        weekday = day.weekday()
        rows.append(f'<tr class="cal-{CLASSES[weekday]}">'
                    f'<td class="calendar-date">{day:%d.%m.%Y}</td><td>{DAYS[weekday]}</td>'
                    + player(item['driver'], item['driver_rank'])
                    + player(item['vip'], item['vip_rank']) + '</tr>')
    return '\n'.join(rows), f'{start:%d.%m.%Y} — {day:%d.%m.%Y}'


def guide_views():
    """Build the menu, tiles and reader in the same order from a single list."""
    links, cards, sections = [], [], []
    for slug, guide in load('data/guides.json').items():
        if not all(re.fullmatch(r'[a-z][a-z0-9_-]*', key) for key in (slug, *guide.values())):
            raise ValueError(f'Invalid guide key near {slug}')
        section = read('_src/' + guide['section'] + '.html').rstrip()
        if f'id="{slug}"' not in section:
            raise ValueError(f'Missing destination for guide #{slug}')
        sections.append(section)
        title = '{{text:' + guide['title'] + '}}'
        description = '{{text:' + guide['description'] + '}}'
        icon = '{{icon:' + guide['icon'] + '}}'
        theme = guide['theme']
        links.append(f'<a href="#{slug}">{icon}{title}</a>')
        cards.append(f'<a href="#{slug}" class="chapter {theme}">\n'
                     f'<span class="art"><span class="painting"></span></span><span class="chapter-copy"><strong>{title}</strong>'
                     f'<small>{description}</small></span>' + '{{icon:forward}}\n</a>')
    return {'guide_links': '\n'.join(links), 'guide_cards': '\n'.join(cards),
            'guide_sections': '\n'.join(sections)}


def source(ru):
    page = re.sub(r'{{section:(\w+)}}', lambda m: read('_src/' + m[1] + '.html').rstrip(),
                  read('_src/index.html'))
    for slot, content in guide_views().items():
        page = page.replace('{{' + slot + '}}', content)
    values = {'officer:' + k: escape(v) for k, v in load('data/leadership.json').items()}
    values.update({'text:' + key: escape(text) for key, text in ru.items()})
    members = load('data/members.json')
    if set(members) != set(DAYS[:5]):
        raise ValueError('Expected all five weekday rosters')
    counts = []
    for i, day in enumerate(DAYS[:5]):
        n = len(members[day])
        counts.append(n)
        values[f'roster:{i}'] = roster_html(members[day])
        values[f'total:{i}'] = str(n)
        values[f'count:{i}'] = escape(ru['passengers'].format(count=n))
    sizes = sorted(set(counts))
    size = str(sizes[0]) if len(sizes) == 1 else f'{sizes[0]}–{sizes[-1]}'
    values.update(size=size, description=escape(ru['weekday_roster'].format(count=size)))
    values['calendar'], values['period'] = calendar(load('data/trains.json'))
    values['labels'] = escape(inline_json([ru['calendar_dash'], ru['calendar_empty']]))
    values['dash'] = escape(ru['calendar_dash'])
    values['news'] = '\n'.join(f'<p data-message="{escape(key)}">{escape(ru[key])}</p>'
                               for key in load('data/news.json')) or f'<p>{escape(ru["coming_soon"])}</p>'
    for icon in re.findall(r'<symbol id="i-([a-z-]+)"', page):
        values['icon:' + icon] = (f'<svg aria-hidden="true" class="icon i-{icon}">'
                                  f'<use href="#i-{icon}"></use></svg>')
    return page, values


@lru_cache(None)
def url(path, offline):
    file = (ROOT / path).resolve()
    if not file.is_relative_to(ROOT) or not file.is_file():
        raise ValueError(f'Missing local asset {path}')
    content = file.read_bytes()
    if offline:
        return 'data:' + MIME[file.suffix] + ';base64,' + base64.b64encode(content).decode()
    return path + '?v=' + sha256(content).hexdigest()[:12]


def stylesheet(name, offline):
    path = 'css/' + name + '.css'
    css = read(path)
    # CSS paths resolve relative to css/ online and to the HTML file offline.
    def resolve(m):
        resource = (ROOT / 'css' / m[1]).resolve().relative_to(ROOT).as_posix()
        ref = url(resource, offline)
        return f'url("{ref}")' if offline else m[0]

    css = re.sub(r'''url\(["']?([^"')]+)["']?\)''', resolve, css)
    if offline:
        return '<style>\n' + css + '</style>'
    return f'<link rel="stylesheet" href="{url(path, False)}">'


def script(name, offline):
    path = 'js/' + name + '.js'
    if offline:
        return '<script>\n' + read(path) + '</script>'
    return f'<script defer src="{url(path, False)}"></script>'


def render(page, fields, locales, offline):
    gear = load('data/gear.json')
    gear['images'] = {k:url(path, offline) for k, path in gear['images'].items()}
    languages = locales if offline else {k:url(f'languages/{k}.json', False) for k in locales}
    styles = [stylesheet(name, offline) for name in CSS]
    if offline:
        for license_file in sorted((ROOT / 'fonts').glob('*-OFL.txt')):
            styles.append('<!--\n' + license_file.read_text(encoding='utf-8') + '\n-->')
    # Expand only template image tags, never arbitrary player or news text.
    page = re.sub(r'(src|srcset)="(images/[^"]+)"', lambda m: m[1] + '="' + url(m[2], offline) + '"', page)
    return fill(page, dict(fields, favicon=url('images/alliance/favicon.png', offline),
                           styles='\n'.join(styles), gear=inline_json(gear),
                           languages=inline_json(languages),
                           scripts='\n'.join(script(name, offline) for name in JS))).encode()


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def standalone(content):
    # Legacy one-file builds can have optional remote fonts, but no local dependencies.
    markup = re.sub(rb'<script(?![^>]*\bsrc=)[^>]*>.*?</script>', b'', content, flags=re.S)
    return (b'data:image/' in markup and b'</html>' in markup
            and not re.search(rb'<script[^>]+\bsrc=|<link[^>]+href="(?!https:|data:image/)|<img[^>]+src="(?!data:)', markup))


def previous(base, current):
    previous_path = ROOT / PREVIOUS
    if not base:
        if not (ROOT / '.git').exists():
            return previous_path.read_bytes()
        base = 'origin/main'
    # Compare against an immutable commit, never the previous run of this script.
    rev = git('rev-parse', '--verify', base + '^{commit}').decode().strip()
    files = git('ls-tree', '-r', '--name-only', rev).decode().splitlines()
    live = git('show', rev + ':index.html')
    if standalone(live):
        return live
    if CURRENT not in files:
        raise ValueError('No standalone copy at ' + base)
    released = git('show', rev + ':' + CURRENT)
    if released == current:
        return git('show', rev + ':' + PREVIOUS)
    return released


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Fail on outdated files without writing')
    parser.add_argument('--base', help='Verified release ref, defaults to origin/main inside a clone')
    args = parser.parse_args()
    locales = {lang: load('languages/' + lang + '.json') for lang in ('ru','en','es','tr')}
    for lang, strings in locales.items():
        if strings.keys() != locales['ru'].keys() or not all(isinstance(x,str) and x for x in strings.values()):
            raise ValueError('Check translations in ' + lang)
        for key in ('passengers', 'weekday_roster'):
            if strings[key].count('{count}') != 1:
                raise ValueError(f'Missing count placeholder for {lang}/{key}')
    if len(set(locales['ru'].values())) != len(locales['ru']):
        raise ValueError('Reuse a single key for identical Russian phrases')
    page, fields = source(locales['ru'])
    current = render(page, fields, locales, True)
    outputs = {PREVIOUS:previous(args.base, current), CURRENT:current,
               'index.html':render(page, fields, locales, False)}
    if not standalone(outputs[PREVIOUS]) or not standalone(current):
        raise ValueError('Refusing to replace a backup with a dependent page')
    for path, data in outputs.items():
        dest = ROOT / path
        print(f'{len(data):9,} {path}')
        if dest.exists() and dest.read_bytes() == data:
            continue
        if args.check:
            raise SystemExit('Outdated artifact: ' + path)
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix('.html.tmp')
        tmp.write_bytes(data)
        tmp.replace(dest)


if __name__ == '__main__':
    main()
