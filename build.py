# Builds docs/ from src/: python3 build.py
# Test build: python3 build.py OUTDIR CONFIG_FILE
import base64,hashlib,os,shutil
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda f:open('src/'+f,encoding='utf-8').read()
AR='U+0600-06FF,U+0750-077F,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC'; LA='U+0000-00FF,U+2000-200B,U+2010-206F,U+00D7'
css=''
for sub,rng in (('arabic',AR),('latin',LA)):
    b=base64.b64encode(open('src/fonts/readex-pro-%s-wght-normal.woff2'%sub,'rb').read()).decode()
    css+='@font-face{font-family:"Readex";font-weight:160 700;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}\n'%(b,rng)
import sys
cfg=open(sys.argv[2],encoding='utf-8').read() if len(sys.argv)>2 else R('config.js')
OUT=sys.argv[1] if len(sys.argv)>1 else 'docs'
CONNECT='https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com'
html=R('page.html').replace('<!--MARK-->',R('mark.svg')).replace('/*CONNECT*/',CONNECT if 'localhost' not in cfg else 'http://localhost:*').replace('/*FONTS*/',css).replace('/*CSS*/',R('style.css').replace('/*RAMADAN*/','data:image/svg+xml;base64,'+base64.b64encode(R('ramadan.svg').encode()).decode())).replace('/*JS*/',R('app.js').replace('/*CARD*/',R('card.js')).replace('/*CALENDAR*/',R('calendar.js')).replace('/*UI*/',R('ui.js')).replace('/*MASCOT*/',R('mascot.js')).replace('/*SYNC*/',R('sync.js')).replace('/*CONFIG*/',cfg))
os.makedirs(OUT+'/icons',exist_ok=True)
open(OUT+'/index.html','w',encoding='utf-8').write(html)
open(OUT+'/sw.js','w').write(R('sw.js').replace('__VERSION__',hashlib.sha256(html.encode()).hexdigest()[:10]))
for f in os.listdir('src/icons'): shutil.copy('src/icons/'+f,OUT+'/icons/')
shutil.copy('src/manifest.webmanifest',OUT+'/')
