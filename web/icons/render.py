import sys, os
from playwright.sync_api import sync_playwright
D = os.path.dirname(os.path.abspath(__file__)) + '/out'
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={'width': 1024, 'height': 1024})
    for f in sorted(os.listdir(D)):
        if not f.endswith('.svg'): continue
        pg.set_content(f'<html><body style="margin:0;background:transparent">{open(D + "/" + f).read()}</body></html>')
        pg.wait_for_timeout(200)
        pg.locator('svg').screenshot(path=f'{D}/{f[:-4]}.png', omit_background=True)
        print('png', f[:-4])
    b.close()
