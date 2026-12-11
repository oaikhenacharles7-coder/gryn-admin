import fs from 'node:fs';
import path from 'node:path';
import {build} from 'esbuild';

// Keep the two entry points usable when secondary asset requests stall.
// The HTML contains public client code only. Staff data still requires the authenticated API.
export async function packageDashboards(output) {
 const bundle=await build({
  entryPoints:['public/portal.mjs'], bundle:true, platform:'browser',format:'esm',
  target:'es2022',minify:true,write:false,metafile:true,external:['/vendor/*']
 });
 const module=Object.values(bundle.metafile.outputs)[0];
 if(module.exports.length||module.imports.some(i=>i.kind!=='dynamic-import'))throw Error('Unexpected dashboard startup import or export');
 const code=bundle.outputFiles[0].text;
 if(/<\/script/i.test(code))throw Error('Unsafe inline dashboard script');
 for(const name of ['dashboard.html','staff.html']){
  const out=path.join(output,name);
  let html=fs.readFileSync(out,'utf8');
  const links=/<link rel="stylesheet" href="\/?([\w.-]+\.css)(?:\?[^"]*)?">/g;
  html=html.replace(links,(_,file)=>{
   const css=fs.readFileSync(path.join(output,file),'utf8');
   if(/<\/style|@import\b/i.test(css))throw Error('Unexpected external dependency in '+file);
   return '<style data-source="'+file+'">'+css+'</style>';
  });
  const entry=/import\('\.\/portal\.mjs[^']*'\)\.catch/;
  if(!entry.test(html))throw Error('Missing dashboard entry point in '+name);
  html=html.replace(/<link rel="modulepreload"[^>]*>/g,'')
   .replace('<script type="module" src="/document-sharing.mjs"></script>','')
   .replace(entry,()=>'(async()=>{\n'+code+'\n})().catch');
  if(!html.includes('data-source="workspace.css"')||!html.includes('data-source="portal.css"'))throw Error('Missing core styles');
  fs.writeFileSync(out,html);
  console.log(name, Object.keys(bundle.metafile.inputs).length,'modules bundled,',Buffer.byteLength(html),'bytes');
 }
}
