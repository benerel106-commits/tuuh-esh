"""Шинэ хэсгүүд: харгалзуулах, он цагийн тест, сурах (хураангуй, он цаг, харьцуулалт, тэмдэглэл)."""
import sys
from playwright.sync_api import sync_playwright

out = sys.argv[1] if len(sys.argv) > 1 else '/tmp/shots'
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: m.type == 'error' and errs.append(m.text))
    pg.goto('http://localhost:8765/index.html?v=test'); pg.wait_for_timeout(500)
    # харгалзуулах
    pg.click('text=Харгалзуулах даалгавар')
    pg.wait_for_selector('#ms0')
    for i in range(6):
        opts = pg.eval_on_selector(f'#ms{i}', 'e=>[...e.options].map(o=>o.value)')
        pg.select_option(f'#ms{i}', str(i) if i < 4 else opts[1])  # 4 зөв, бусад санамсаргүй
    pg.click('#mchk'); pg.wait_for_selector('.exp')
    pg.screenshot(path=f'{out}/6-match.png', full_page=True)
    pg.once('dialog', lambda d: d.accept()); pg.click('text=Тестийг дуусгах')
    pg.wait_for_selector('.grade')
    # он цагийн тест
    pg.click('nav button[data-v=test]'); pg.click('text=Он цагийн зэрэгцүүлэлт')
    pg.wait_for_selector('.opt'); pg.click('#o1'); pg.wait_for_selector('.exp')
    pg.screenshot(path=f'{out}/7-tl-q.png', full_page=True)
    # сурах
    pg.click('nav button[data-v=learn]'); pg.wait_for_timeout(200)
    pg.screenshot(path=f'{out}/8-summary.png', full_page=True)
    pg.click('text=🕰 Он цаг'); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{out}/9-timeline.png', full_page=False)
    pg.click('text=⚖️ Харьцуулалт'); pg.wait_for_timeout(150)
    pg.screenshot(path=f'{out}/10-compare.png', full_page=False)
    pg.click('text=📒 Тэмдэглэл'); pg.fill('#nt', 'туршилт')
    # шалгалтын загвар 2-р хэсэг байгаа эсэх
    pg.click('nav button[data-v=test]'); pg.click('text=Шалгалтын загвар')
    n = pg.evaluate('sess.ids.length'); m = pg.evaluate('sess.ids.filter(i=>QMAP[i].m).length')
    print('mock', n, 'match in mock', m)
    st = pg.evaluate("JSON.parse(localStorage.getItem('tuuhEsh_v1'))")
    print('answered', sum(a['n'] for a in st['ans'].values()), 'mist', len(st['mist']), 'tests', [t['p'] for t in st['tests']])
    b.close()
print('errors:', errs or 'none')
