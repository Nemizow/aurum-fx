"""Generate a self-contained HTML file for Mac/Windows without server."""
from pathlib import Path
from base64 import b64encode
ROOT=Path(__file__).parent
WEB=ROOT/'web'
html=(WEB/'index.html').read_text(encoding='utf-8')
css=(WEB/'style.css').read_text(encoding='utf-8')
asset=b64encode((WEB/'assets'/'capital.jpg').read_bytes()).decode('ascii')
css=css.replace("url('assets/capital.jpg')","url('data:image/jpeg;base64,"+asset+"')")
html=html.replace('<link rel="stylesheet" href="style.css">','<style>\n'+css+'\n</style>')
for name in ['rates.js','app.js']:
    html=html.replace('<script defer src="'+name+'"></script>','')
scripts='\n'.join('<script>\n'+(WEB/name).read_text(encoding='utf-8')+'\n</script>' for name in ['rates.js','app.js'])
html=html.replace('</body>',scripts+'\n</body>')
(ROOT/'AURUM FX.html').write_text(html,encoding='utf-8')
print('Standalone file generated:',(ROOT/'AURUM FX.html').stat().st_size,'bytes')
