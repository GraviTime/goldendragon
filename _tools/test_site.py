"""Check the modular page over HTTP and each recovery file in isolation."""
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import shutil
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PANEL = '.train-calendar-accordion'
LANGS = ('ru', 'en', 'es', 'tr')
MOSCOW = timezone(timedelta(hours=3))


def read(path):
    return (ROOT / path).read_text(encoding='utf-8')


def data(name):
    return json.loads(read(name + '.json'))


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


@contextmanager
def server():
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as http:
        thread = Thread(target=http.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{http.server_port}/'
        finally:
            http.shutdown()
            thread.join()


def change_language(page, code):
    page.select_option('#site-language', code)
    page.wait_for_function('code => document.documentElement.lang === code', arg=code)
    assert page.locator('#lang-code').text_content() == code.upper()


def check_calendar(page):
    rows = page.locator(PANEL + ' tbody tr')
    cells = rows.evaluate_all('rs => rs.map(r => [...r.cells].map(c => c.textContent))')
    dates = [datetime.strptime(r[0], '%d.%m.%Y').replace(tzinfo=MOSCOW) for r in cells]
    assert dates
    monday = dates[0] + timedelta(days=14 - dates[0].weekday())
    # Sunday to Monday in Moscow, even for a browser set to New York time.
    for instant in (monday - timedelta(seconds=1), monday, dates[-1] + timedelta(days=15)):
        page.clock.set_fixed_time(instant)
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
        start = instant.date() - timedelta(days=7 + instant.weekday())
        kept = [r[0] for d, r in zip(dates, cells) if d.date() >= start]
        assert page.locator(PANEL + ' tbody tr:not([hidden]) td:first-child').all_text_contents() == kept
        assert page.locator(PANEL + ' .train-calendar-wrap').is_hidden() == (not kept)
        if kept:
            assert page.locator(PANEL + ' small').inner_text().startswith(kept[0])
    page.clock.set_fixed_time(monday)
    page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")
    return [[r[0], r[2], r[3], r[4], r[5]] for r in cells]


def check_data(page, rows):
    roster = data('data/members')
    weekdays = 'Понедельник Вторник Среда Четверг Пятница'.split()
    assert page.locator('.roster li').all_text_contents() == [n for day in weekdays for n in roster[day]]
    positions = ('leader', 'steward', 'goddess', 'recruiter', 'commander')
    officers = data('data/leadership')
    assert page.locator('.officer h3').all_text_contents() == [officers[k] for k in positions]
    trains = data('data/trains')
    assert rows == [[datetime.fromisoformat(t['date']).strftime('%d.%m.%Y'),
                     t['driver'], t['driver_rank'], t['vip'], t['vip_rank']] for t in trains]


def check_images(page):
    results = page.evaluate("""async () => {
      for (const el of document.querySelectorAll('details')) el.open = true;
      const images = Array.from(document.images);
      for (const img of images) img.loading = 'eager';
      await Promise.all(images.map(img => img.decode()));
      await document.fonts.ready;
      return [images.length, images.filter(i => !i.naturalWidth).length];
    }""")
    assert results[0] > 0 and results[1] == 0, results


def open_section(page, slug):
    page.evaluate("slug => location.hash = slug", slug)
    page.wait_for_function('slug => !!document.getElementById(slug).offsetWidth', arg=slug)


def check_navigation(page, archived=False):
    assert page.locator('.hero .action').count() == 0
    if page.locator('.quick-bar').is_visible():
        page.locator('.quick-bar [data-quick="guides"]').click()
    else:
        if page.locator('.nav-toggle').is_visible():
            page.locator('.nav-toggle').click()
        page.locator('[aria-controls="guide-links"]').click()
        page.locator('#guide-links a[href="#taktika"]').click()
    page.wait_for_function("location.hash === '#taktika'")
    expected = (page.locator('.view.guide').evaluate_all('nodes => nodes.map(n => n.id)')
                if archived else list(data('data/guides')))
    for selector in ('.chapters a', '#guide-links a:not([href="#taktika"])', '.view.guide'):
        assert page.locator(selector).evaluate_all('nodes => nodes.map(n => n.id || n.hash.slice(1))') == expected
    page.locator('a.chapter.heroes').click()
    page.locator('#geroi').wait_for()
    topics = page.locator('#geroi .topics-toggle')
    if topics.is_visible():
        topics.click()
    page.locator('#geroi .topic-links a').last.click()
    page.wait_for_function("location.hash.includes('skills')")
    page.locator('.find').click()
    search = page.locator('#search-box input')
    search.fill('Казарм')
    page.locator('.search-results a[href="#soldaty"]').click()
    page.wait_for_function("location.hash === '#soldaty'")
    assert not page.locator('#search-box').is_visible()
    if page.locator('.nav-toggle').is_visible():
        page.locator('.nav-toggle').click()
    page.locator('[aria-controls="guide-links"]').click()
    page.locator('#guide-links a[href="#snaryazhenie"]').click()
    page.wait_for_function("location.hash === '#snaryazhenie'")


def check_new_guides(page):
    open_section(page, 'taktika')
    page.locator('.chapters a[href="#shops"]').click()
    page.locator('#shops').wait_for()
    for store in ('honor', 'trials', 'alliance', 'vip'):
        page.locator(f'.stores a[data-pick="{store}"]').click()
        page.locator(f'[data-store="{store}"]').wait_for()
        assert page.locator('[data-store]:visible').count() == 1
        assert page.locator('.stores [aria-current]').get_attribute('data-pick') == store
        expected = 'monthly' if store == 'honor' else 'weekly'
        assert page.locator('[data-frequency]:visible').get_attribute('data-frequency') == expected
    page.fill('#vip-wallet', '14500')
    assert page.locator('#vip-spend').text_content() == '4\u202f500'
    page.select_option('#vip-hold', '5000')
    assert page.locator('#vip-spend').text_content() == '9\u202f500'

    open_section(page, 'daily')
    assert page.locator('.gkm-times li[aria-current="time"]').count() == 1
    page.locator('#daily .planner').evaluate('el => el.open = true')
    for control, value in [('wallet', 25000), ('so-cost', 1000), ('truck-cost', 200), ('shop-cost', 1200)]:
        page.fill('#' + control, str(value))
    assert page.locator('#sum').text_content() == '1\u202f200'
    assert page.locator('#week').text_content() == '9\u202f600'
    assert page.locator('#balance').text_content() == '5\u202f400'
    page.fill('#wallet', '5000')
    assert page.locator('#daily .balance.short').count() == 1
    page.click('#reset')
    assert page.locator('#balance').text_content() == '—'

    open_section(page, 'vedomye')
    page.select_option('#wing-end', '5')
    page.select_option('#wing-start', '2')
    assert page.locator('#wing-total').text_content() == '16'
    open_section(page, 'soldaty')
    page.click('[data-goal="10"]')
    ranks = page.locator('.army-plan:visible .unit-lvl').evaluate_all(
        'els => els.slice(-3).map(el => el.lastChild.textContent)')
    assert ranks == ['24–26', '27–29', '30']
    for photo in ('.camp-photo', '.rank-atlas button:last-child'):
        page.locator('#soldaty ' + photo).click()
        page.locator('.army-viewer[open] img').evaluate('el => el.decode()')
        page.keyboard.press('Escape')
        assert not page.locator('.army-viewer').is_visible()


def check_train(page, check_title):
    search = page.locator('.player-search input')
    nick = page.locator('#vip tbody tr:not([hidden]) .calendar-player').all_text_contents()
    player = next(n for n in nick if n != '—')
    search.fill(player)
    assert page.locator('#vip tbody tr:not([hidden])').count() > 0
    search.fill('no-player-998877')
    assert page.locator('.no-trips').is_visible()
    page.locator('.rail-tabs a[href="#passengers"]').click()
    page.locator('#passengers').wait_for()
    search.fill(page.locator('.roster li').first.text_content())
    assert page.locator('.roster li:visible').count() >= 1
    search.fill('no-player-998877')
    assert page.locator('.no-members').is_visible()
    page.locator('.rail-tabs a[href="#vip"]').click()
    page.locator('#vip').wait_for()
    page.locator('.today').click()
    assert page.locator('#vip tr.is-today').count() == 1
    page.locator('.nav-brand').click()
    page.locator('.hero[data-art]').wait_for()
    if check_title:
        page.locator('h1.obsidian canvas[aria-hidden="true"]').wait_for()
        assert page.get_by_role('heading', name='Golden Dragon', exact=True).count() == 1
    # Check the free corner of the cloak separately from the banners and sparks.
    page.evaluate('''() => {
        const wind = document.getElementById('wind');
        const crop = wind.width < wind.height ? [340,1340,135,126] : [698,816,95,85];
        const sample = document.createElement('canvas');
        sample.width = sample.height = 22;
        const ctx = sample.getContext('2d');
        window.sampleCloak = () => {
            ctx.clearRect(0,0,22,22);
            ctx.drawImage(wind,...crop,0,0,22,22);
            return sample.toDataURL();
        };
    }''')
    # Sample the lettering independently so cloth movement cannot mask a frozen title.
    if check_title:
        page.evaluate('''() => {
            const title = document.querySelector('h1.obsidian canvas');
            const sample = document.createElement('canvas');
            sample.width = 225;
            sample.height = 45;
            const ctx = sample.getContext('2d');
            window.sampleTitle = () => {
                ctx.clearRect(0,0,225,45);
                ctx.drawImage(title,0,0,225,45);
                return sample.toDataURL();
            };
        }''')
    for sample in (['sampleCloak', 'sampleTitle'] if check_title else ['sampleCloak']):
        initial = page.evaluate('name => window[name]()', sample)
        page.wait_for_function('([name, first]) => first !== window[name]()', arg=[sample, initial])
    page.locator('.effect-toggle').click()
    assert page.locator('.effect-toggle').get_attribute('aria-pressed') == 'false'
    assert page.evaluate('''async () => {
        const paused = sampleCloak(), title = window.sampleTitle?.();
        await new Promise(resolve => setTimeout(resolve, 160));
        return paused === sampleCloak() && title === window.sampleTitle?.();
    }''')


def check_page(browser, base, backup, width):
    ctx = browser.new_context(viewport={'width': width, 'height': 844}, timezone_id='America/New_York',
                              offline=bool(backup), service_workers='block')
    page = ctx.new_page()
    page.set_default_timeout(8000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:120]))
    page.on('response', lambda r: errors.append((r.status, r.url[:120])) if r.status >= 400 else None)

    def intercept(route):
        url = route.request.url
        if not backup and url.startswith(base):
            return route.continue_()
        # The first archived release used optional Google Fonts. Block them too.
        if backup != 'previous' or not url.startswith(('https://fonts.googleapis.com/', 'https://fonts.gstatic.com/')):
            errors.append(url[:120])
        route.abort()

    page.route('**/*', intercept)
    if backup:
        page.set_content(read('backup/' + backup + '.html'))
    else:
        page.goto(base)
    page.evaluate('document.fonts.ready.then(() => true)')
    assert not errors, errors
    assert page.evaluate("""() => [...document.querySelectorAll('a[href^="#"]')]
        .every(a => !a.hash || document.getElementById(a.hash.slice(1)))""")
    toggle = page.locator('.nav-toggle')
    if toggle.is_visible():
        toggle.click()
        assert toggle.get_attribute('aria-expanded') == 'true'
    page.locator('#site-menu a[href="#raspisanie"]').click()
    assert toggle.get_attribute('aria-expanded') == 'false'
    page.wait_for_function("location.hash === '#raspisanie'")
    modern = page.locator('#home').count() > 0
    if not modern:
        page.locator(PANEL + ' summary').click()
    rows = check_calendar(page)
    if backup != 'previous':
        check_data(page, rows)
    if modern:
        check_train(page, check_title=backup != 'previous')
        check_navigation(page, archived=backup == "previous")
    else:
        page.locator('#snaryazhenie .gear-guide-summary').click()
    for role in ('tacticians', 'warriors'):
        page.locator(f'.gear-role-tab[data-role="{role}"]').click()
        assert page.locator('#gear-' + role + ' .gear-step').first.is_visible()
    page.locator('#gear-warriors .gear-jump-btn').first.click()
    assert page.locator('#gear-tacticians').is_visible()
    if modern:
        open_section(page, 'rukovodstvo')
    page.evaluate("document.querySelector('#rukovodstvo').scrollIntoView({behavior: 'instant'})")
    page.wait_for_function('''() => [...document.querySelectorAll('.crest')].every(el =>
        getComputedStyle(el).backgroundImage !== 'none')''')
    check_images(page)
    if modern and backup != 'previous':
        check_new_guides(page)
        assert page.evaluate("""() => {
            const marks = document.querySelectorAll('.nav-logo,.cover-mark img,.signet img');
            return marks.length === 3 && [...marks].every(img =>
                img.src === marks[0].src && img.naturalWidth === 256);
        }""")
        assert page.locator('.banner-crests').evaluate(
            'img => img.naturalHeight > 0 && img.naturalWidth === 4 * img.naturalHeight')
        assert page.locator('link[rel="icon"][type="image/png"]').count() == 1
        assert page.locator('.officer:first-child .crest').evaluate(
            "el => getComputedStyle(el).clipPath.startsWith('polygon(')")
    if modern:
        open_section(page, 'raspisanie')
    # A previous release has its own roster and embedded translations.
    archived = json.loads(page.locator('#language-data').text_content()) if modern and backup == 'previous' else None
    texts = {}
    for code in LANGS:
        change_language(page, code)
        if modern or backup != 'previous':
            locale = archived[code] if archived is not None else data('languages/' + code)
            assert page.locator('#site-menu a[href="#raspisanie"]').inner_text() == locale['train']
            assert locale['calendar_dash'] in page.locator(PANEL + ' small').inner_text()
        if backup != 'previous':
            check_data(page, rows)
        if modern:
            guides = () if backup == 'previous' else (
                'shops', 'shops-vip', 'shops-trials', 'shops-honor', 'daily', 'vedomye')
            for section in ('home', 'geroi', 'snaryazhenie', 'stroitelstvo', 'soldaty',
                            'alliance', 'ustav', 'vs-week', 'season-1', 'passengers', 'vip') + guides:
                open_section(page, section)
                if section == 'home':
                    assert page.locator('.regalia h1').inner_text() == 'Golden Dragon'
                    assert page.evaluate('''() => [...document.querySelectorAll('.regalia h1,.cover-copy span')]
                        .every(el => {
                            const r = el.getBoundingClientRect();
                            return r.width > 1 && r.height > 1 && r.left >= 0 && r.right <= innerWidth;
                        })'''), (backup, code, width)
                    assert page.locator('.cover-copy span').all_text_contents() == [
                        locale['drag_server_104'], locale['stronger_together']]
                    assert page.evaluate('''() => [...document.querySelectorAll('.nav-brand, .quick-bar a')]
                        .filter(a => a.offsetWidth).every(a =>
                          a.scrollWidth <= a.clientWidth + 1 && a.getBoundingClientRect().left >= 0 &&
                          a.getBoundingClientRect().right <= innerWidth)'''), (backup, code, width)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (
                    backup, section, code, width)
        else:
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), (backup, code, width)
        texts[code] = page.evaluate("""() => [document.title, ...Array.from(
          document.querySelectorAll('body *:not(style,script)'), el =>
          [el.getAttribute('aria-label'), el.getAttribute('alt'), el.getAttribute('title'),
           ...[...el.childNodes].filter(n => n.nodeType === 3).map(n => n.data.trim())]) ]""")
    if not backup:
        page.reload()
        page.wait_for_function("document.documentElement.lang === 'tr'")
    change_language(page, 'ru')
    assert not errors, errors
    ctx.close()
    print(f"{width}px {backup or 'site'} OK", flush=True)
    return texts


def main():
    with server() as base, sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=shutil.which('chromium'))
        for width in (390, 1280, 320):
            live = check_page(browser, base, None, width)
            portable = check_page(browser, base, 'index', width)
            assert live == portable, 'Text or accessibility labels differ in the backup'
            check_page(browser, base, 'previous', width)
        browser.close()


if __name__ == '__main__':
    main()
