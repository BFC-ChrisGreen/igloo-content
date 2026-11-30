import sys, os, subprocess, time
from playwright.sync_api import sync_playwright
FPS = 20; W, H, CUBE = 3840, 1920, 1280
LEN = {'wake': 22, 'king': 22, 'fall': 20, 'dawn': 22}
for cut in sys.argv[1:]:
    d = f'frames_{cut}'; os.makedirs(d, exist_ok=True)
    n = LEN[cut] * FPS; done = len([f for f in os.listdir(d) if f.endswith('.jpg')])
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        pg = b.new_page(viewport={'width': W, 'height': H})
        pg.goto(f'file://' + os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'dist', 'hollow-crown.html')) + f'?mode=igloo&cube={CUBE}&render={cut}'); pg.wait_for_timeout(4000)
        t0 = time.time()
        for i in range(done, n):
            pg.evaluate(f'__renderAt({i / FPS})')
            pg.screenshot(path=f'{d}/{i:05d}.jpg', type='jpeg', quality=93)
            if i % 40 == 0: print(cut, i, n, f'{time.time() - t0:.0f}s', flush=True)
        b.close()
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS), '-i', f'{d}/%05d.jpg', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', f'hollow-crown-{cut}.mp4'], check=True)
    print('DONE', cut, os.path.getsize(f'hollow-crown-{cut}.mp4') // 1024, 'KB', flush=True)
