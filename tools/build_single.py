"""Builds single-file copies of the prototype pages into dist/ (CSS, fonts, images and scripts inlined),
so a page can be e-mailed or opened from anywhere. The coolant module stays a separate file in dist/modules/.
Usage: python3 tools/build_single.py"""
import base64, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.join(ROOT, 'dist')
MIME = {'woff2': 'font/woff2', 'woff': 'font/woff', 'ttf': 'font/ttf', 'svg': 'image/svg+xml', 'png': 'image/png'}

def data_uri(path):
    ext = path.rsplit('.', 1)[1].lower()
    with open(path, 'rb') as f:
        return f'data:{MIME.get(ext, "application/octet-stream")};base64,' + base64.b64encode(f.read()).decode()

def inline_css(css_path):
    css = open(css_path, encoding='utf-8').read()
    base = os.path.dirname(css_path)
    # keep only woff2 for the icon font (smaller file); every browser in use supports it
    css = re.sub(r',\s*url\("[^"]+"\) format\("(woff|truetype|svg)"\)', '', css)
    def rep(m):
        ref = m.group(1).split('#')[0].split('?')[0]
        p = os.path.normpath(os.path.join(base, ref))
        return f'url("{data_uri(p)}")' if os.path.exists(p) else m.group(0)
    return re.sub(r'url\("([^"]+)"\)', rep, css)

def build(page, out_name):
    src = open(os.path.join(ROOT, page), encoding='utf-8').read()
    src = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + open(os.path.join(ROOT, m.group(1)), encoding='utf-8').read().replace('</script>', '<\\/script>') + '\n</script>', src)
    src = re.sub(r'<link rel="stylesheet" href="([^"]+)">', lambda m: '<style>\n' + inline_css(os.path.join(ROOT, m.group(1))) + '\n</style>', src)
    logo = data_uri(os.path.join(ROOT, 'img', 'chemico-logo.png'))
    src = src.replace('href="img/chemico-logo.png"', f'href="{logo}"')
    # images referenced from scripts (logo) — swap the path for the data URI at runtime
    logo_blue = data_uri(os.path.join(ROOT, 'img', 'chemico-logo-blue.png'))
    src = src.replace('<div id="root"></div>', f'<div id="root"></div>\n<script>window.CMIS_LOGO = "{logo}"; window.CMIS_LOGO_BLUE = "{logo_blue}";</script>', 1)
    with open(os.path.join(DIST, out_name), 'w', encoding='utf-8') as f:
        f.write(src)
    return os.path.getsize(os.path.join(DIST, out_name))

if __name__ == '__main__':
    shutil.rmtree(DIST, ignore_errors=True)
    os.makedirs(DIST)
    print('index  ', build('index.html', 'index.html'))
    print('scanner', build('scanner.html', 'scanner.html'))
    shutil.copytree(os.path.join(ROOT, 'modules'), os.path.join(DIST, 'modules'))
    # the web app links to scanner.html; keep that name next to it
    print('done ->', DIST)
