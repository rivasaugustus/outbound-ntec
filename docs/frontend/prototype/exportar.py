# Gera prototipo.html (autocontido, abre offline) em cada pasta de tela a partir de app/.
# Uso: cd docs/frontend/prototype && python3 exportar.py
import re,base64,os
A='app'
html=open(f'{A}/index.html').read()
css=open(f'{A}/app.css').read()
def b64(p): return 'data:image/png;base64,'+base64.b64encode(open(p,'rb').read()).decode()
imgs={'assets/mascote.png':b64(f'{A}/assets/mascote.png'),'assets/mascote-rosto.png':b64(f'{A}/assets/mascote-rosto.png')}
def js(src):
    s=open(f'{A}/{src}').read()
    for k,v in imgs.items(): s=s.replace(k,v)
    return s.replace('</script>','<\\/script>')
scripts=re.findall(r'<script src="([^"]+)"></script>',html)
body=html.split('<link rel="stylesheet" href="app.css">')[0]
F={'inicio':('inicio','ana'),'envios-de-hoje':('envios','ana'),'conversas':('conversas','ana'),'contatos':('contatos','ana'),'empresas':('empresas','ana'),'importar':('importar','ana'),
 'ats':('ats','ana'),'conciliacao':('conciliacao','gabriel'),'modelos':('modelos','ana'),'painel-semanal':('painel','gabriel'),'evolucao':('evolucao','gabriel'),'hunters':('hunters','gabriel'),
 'competicao':('competicao','gabriel'),'testes-ab':('testes-ab','gabriel'),'ciclos-e-semanas':('ciclos','gabriel'),'alocacoes':('alocacoes','gabriel'),'cadencia-e-mensagens':('cadencia','gabriel'),
 'personas':('personas','gabriel'),'setores-e-portes':('setores','gabriel'),'bloqueios':('bloqueios','gabriel'),'pessoas-e-papeis':('pessoas','igor'),'login':('inicio','logout')}
for d,(route,viewer) in F.items():
    pre=f"<script>try{{const s=JSON.parse(localStorage.getItem('proto-state')||'{{}}');s.viewer='{viewer}';localStorage.setItem('proto-state',JSON.stringify(s))}}catch(e){{}}if(!location.hash)location.hash='{route}';</script>"
    out=(f'<!doctype html>\n<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
         f'<title>Outbound NTec · {d}</title>'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500&display=swap">'
         f'<style>{css}</style></head><body>\n<div id="root"></div>\n<div class="toasts" aria-live="polite"></div>\n{pre}\n'
         + '\n'.join(f'<script>{js(s)}</script>' for s in scripts) + '\n</body></html>\n')
    os.makedirs(d,exist_ok=True); open(f'{d}/prototipo.html','w').write(out)
print(len(F), os.path.getsize('envios-de-hoje/prototipo.html'))
