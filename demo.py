"""Builds the try-out page (made-up data, no account): python3 demo.py OUT.html"""
import pathlib, re, subprocess, sys, tempfile
here = pathlib.Path(__file__).parent
with tempfile.TemporaryDirectory() as t:
    subprocess.run([sys.executable, here / 'build.py', t, here / 'src/config.demo.js'], check=True)
    s = (pathlib.Path(t) / 'index.html').read_text()
def sub(pat, new):
    global s
    s, n = re.subn(pat, lambda m: new, s, count=1)
    assert n == 1, pat
sub(r'viewport-fit=cover', 'viewport-fit=auto')
sub(r'<meta http-equiv="Content-Security-Policy"[^>]*>\n', '')
sub(r'<title>ImplantLog</title>', '<title>ImplantLog - نسخة تجريبية</title>\n<meta name="claude:search" content="Try-out copy of ImplantLog, an Arabic dental implant case tracker with made-up cases. Cases with follow-up steps in Palmer notation, plus a month calendar with implant appointments, busy times, working hours per day and free slots to book. Deep green header, white cards.">')
for rel in ('manifest', 'icon', 'apple-touch-icon'): sub(rf'<link rel="{rel}"[^>]*>\n', '')
# The viewer blocks downloads and printing.
sub(r'</style>', '[data-act=card-pdf],[data-act=card-print],[data-act=backup],[data-act=csv]{display:none!important}\n</style>')
pathlib.Path(sys.argv[1]).write_text(s)
