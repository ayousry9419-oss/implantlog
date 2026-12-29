# Builds docs/ from src/: python3 build.py
import base64,hashlib,os,shutil
os.chdir(os.path.dirname(os.path.abspath(__file__)))
R=lambda f:open('src/'+f,encoding='utf-8').read()
AR='U+0600-06FF,U+0750-077F,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC'; LA='U+0000-00FF,U+2000-200B,U+2010-206F,U+00D7'
css=''
for fam,file,w in [('Plex Arabic','ibm-plex-sans-arabic-%s-400-normal','400'),('Plex Arabic','ibm-plex-sans-arabic-%s-600-normal','600'),('Alexandria','alexandria-%s-wght-normal','100 900')]:
    for sub,rng in (('arabic',AR),('latin',LA)):
        b=base64.b64encode(open('src/fonts/'+file%sub+'.woff2','rb').read()).decode()
        css+='@font-face{font-family:"%s";font-weight:%s;font-display:swap;src:url(data:font/woff2;base64,%s) format("woff2");unicode-range:%s}\n'%(fam,w,b,rng)
html=R('page.html').replace('/*FONTS*/',css).replace('/*CSS*/',R('style.css')).replace('/*JS*/',R('app.js').replace('/*CARD*/',R('card.js')))
os.makedirs('docs/icons',exist_ok=True)
open('docs/index.html','w',encoding='utf-8').write(html)
open('docs/sw.js','w').write(R('sw.js').replace('__VERSION__',hashlib.sha256(html.encode()).hexdigest()[:10]))
shutil.copy('src/manifest.webmanifest','docs/')
