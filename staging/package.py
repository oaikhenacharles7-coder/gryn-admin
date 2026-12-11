import json,base64,pathlib
def item(path,name=None):
 p=pathlib.Path(path)
 return dict(file=name or path,data=base64.b64encode(p.read_bytes()).decode(),encoding='base64')
gateway=pathlib.Path('api/gateway.cjs').read_text()
sample=pathlib.Path('api/sample-mail.cjs').read_text()
gateway=gateway.replace("require('./sample-mail.cjs')",'(() => { const module={exports:{}};\n'+sample+'\nreturn module.exports; })()')
f=[item('vercel.json'),dict(file='api/gateway.js',data=base64.b64encode(gateway.encode()).decode(),encoding='base64'),item('index.html')]
root=pathlib.Path('../.vercel/output/static')
page=(root/'staff.html').read_text()
i=page.index('>',page.index('<body'))+1
pathlib.Path('staff.html').write_text(page[:i]+'<div style="position:fixed;z-index:99999;bottom:0;left:0;background:#421d52;color:white;padding:4px 12px;font:12px system-ui;pointer-events:none">STAGING · SAMPLE DATA · READ ONLY</div>'+page[i:])
f.extend([item('staff.html'),item(root/'brand-logo.png','brand-logo.png')])
for p in (root/'features').glob('*.mjs'):f.append(item(p,'features/'+p.name))
pathlib.Path('files.json').write_text(json.dumps(f))
