"""Сайтыг утасны хэмжээгээр нээж, гол урсгалыг шалгана."""
import sys
from playwright.sync_api import sync_playwright

URL = 'http://localhost:8765/index.html'
out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto(URL); pg.wait_for_timeout(600)
    pg.screenshot(path=f'{out}/1-home.png')
    # өдрийн даалгавар: 3 асуултад хариулна (нэгийг нь буруу)
    pg.click('text=Өнөөдрийн даалгавар эхлэх')
    for i in range(3):
        pg.wait_for_selector('.opt')
        pg.click('#o0' if i != 1 else '#o4')
        pg.wait_for_selector('.exp')
        if i == 0:
            pg.screenshot(path=f'{out}/2-answer.png', full_page=True)
        pg.click('#after .btn:not(.sm)')
    pg.once('dialog', lambda d: d.accept())
    pg.click('text=Тестийг дуусгах')
    pg.wait_for_selector('.grade')
    pg.screenshot(path=f'{out}/3-result.png', full_page=True)
    pg.click('nav button[data-v=cards]')
    pg.click('.flash'); pg.wait_for_timeout(100)
    pg.screenshot(path=f'{out}/4-card.png')
    pg.click('text=Мэдсэн')
    pg.click('nav button[data-v=notes]'); pg.fill('#nt', 'Туршилт тэмдэглэл')
    pg.click('nav button[data-v=stats]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/5-stats.png', full_page=True)
    st = pg.evaluate("JSON.parse(localStorage.getItem('tuuhEsh_v1'))")
    print('answered', sum(a['n'] for a in st['ans'].values()), 'mistakes', len(st['mist']), 'cards', len(st['cards']), 'notes', list(st['notes'].keys()), 'tests', len(st['tests']))
    print('sw', pg.evaluate("navigator.serviceWorker.controller ? 'active' : 'pending'"))
    b.close()
print('errors:', errs or 'none')
