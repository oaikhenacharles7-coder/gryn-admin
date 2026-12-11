import json,base64,pathlib
def item(path,name=None):
 p=pathlib.Path(path)
 return dict(file=name or path,data=base64.b64encode(p.read_bytes()).decode(),encoding='base64')
f=[item('vercel.json'),item('api/gateway.cjs','api/gateway.js'),item('index.html')]
root=pathlib.Path('../.vercel/output/static')
page=(root/'staff.html').read_text()
i=page.index('>',page.index('<body'))+1
pathlib.Path('staff.html').write_text(page[:i]+'<div style="position:fixed;z-index:99999;bottom:0;left:0;background:#421d52;color:white;padding:4px 12px;font:12px system-ui;pointer-events:none">STAGING · SAMPLE DATA · READ ONLY</div>'+page[i:])
f.extend([item('staff.html'),item(root/'brand-logo.png','brand-logo.png')])
for p in (root/'features').glob('*.mjs'):f.append(item(p,'features/'+p.name))
pathlib.Path('files.json').write_text(json.dumps(f))
