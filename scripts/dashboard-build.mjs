import fs from 'node:fs';
import {createHash} from 'node:crypto';
import path from 'node:path';
import { build, transform } from 'esbuild';

const screens = {
  workflow: 'workflow-desk',
  email: 'staff-email',
  enquiries: 'school-enquiries',
  'study-cost': 'study-cost',
  social: 'social-workspace',
  security: 'security-panel',
  summaries: 'module-lists',
  emailSetup: 'email-setup',
  socialSetup: 'social-setup',
  coridr: 'coridr',
  quarterly: 'quarterly-commission',
  tools: 'workspace-tool-dialog',
};
const features = Object.values(screens);
async function stylesheet(file) {
  const source = await fs.promises.readFile(path.join('public', file), 'utf8');
  if (/<\/style|@import\b/i.test(source)) throw Error('Unexpected external dependency in ' + file);
  const { code } = await transform(source, {
    loader: 'css',
    minify: true,
    target: 'es2022',
    legalComments: 'none',
  });
  if (/<\/style/i.test(code)) throw Error('Unsafe CSS');
  return code;
}
export function frontendOptions(env = process.env) {
  return {
    modules: env.GRYN_STAFF_MODULES === 'true',
    focus: env.GRYN_FOCUS_DASHBOARD === 'true',
    readOnlyPreview: env.GRYN_READ_ONLY_PREVIEW === 'true' && env.VERCEL_ENV === 'preview',
    workflow: env.GRYN_WORKFLOW_AUTOMATION === 'true',
    security: env.GRYN_SECURITY_V2 === 'true',
    saves: env.GRYN_COMPACT_SAVES === 'true',
  };
}

// Leave dashboard startup independent of feature downloads. Each optional
// screen is a self-contained, content-addressed module with no dependency chain.
export async function packageDashboards(output) {
  const common = {
    bundle: true,
    platform: 'browser',
    format: 'esm',
    target: 'es2022',
    minify: true,
    metafile: true,
    external: ['/vendor/*'],
    legalComments: 'none',
  };
  const chunks = await build({
    ...common,
    entryPoints: features.map((f) => 'public/' + f + '.mjs'),
    plugins: [
      {
        name: 'mail-styles',
        setup(ctx) {
          ctx.onLoad({ filter: /staff-email\.mjs$/ }, async (args) => {
            const css = await stylesheet('mailbox.css');
            const script = await fs.promises.readFile(args.path, 'utf8');
            return {
              loader: 'js',
              contents: `if(!document.querySelector('style[data-source="mailbox.css"]')){
     const style=document.createElement('style');
     style.dataset.source='mailbox.css';
     style.textContent=${JSON.stringify(css)};
     document.head.append(style);
    }\n${script}`,
            };
          });
        },
      },
    ],
    outdir: path.join(output, 'features'),
    entryNames: '[name]-[hash]',
    outExtension: { '.js': '.mjs' },
  });
  const urls = new Map(
    Object.entries(chunks.metafile.outputs).map(([file, info]) => [
      path.basename(info.entryPoint),
      '/features/' + path.basename(file),
    ]),
  );
  const featureURLs = Object.fromEntries(
    Object.entries(screens).map(([key, file]) => [key, urls.get(file + '.mjs')]),
  );
  const bundle = await build({
    ...common,
    entryPoints: ['public/portal.mjs'],
    write: false,
    define: { __GRYN_FEATURES__: JSON.stringify(frontendOptions()), __GRYN_CHUNKS__: JSON.stringify(featureURLs) },
    plugins: [
      {
        name: 'optional-screens',
        setup(ctx) {
          ctx.onResolve({ filter: /\.mjs$/ }, (args) => {
            if (args.kind !== 'dynamic-import') return;
            const url = urls.get(path.basename(args.path));
            if (url) return { path: url, external: true };
          });
        },
      },
    ],
  });
  const module = Object.values(bundle.metafile.outputs)[0];
  if (module.exports.length || module.imports.some((i) => i.kind !== 'dynamic-import'))
    throw Error('Unexpected dashboard startup import or export');
  const code = bundle.outputFiles[0].text;
  if (/<\/script/i.test(code)) throw Error('Unsafe inline dashboard script');
  const asset=(kind,source,ext)=>{
    const name=kind+'-'+createHash('sha256').update(source).digest('hex').slice(0,20)+'.'+ext;
    fs.writeFileSync(path.join(output,'features',name),source);
    return '/features/'+name;
  };
  const core=asset('core',code,'mjs');
  // Preserve the original brand artwork, but reuse a compact content-addressed image at rendered size.
  const brand=asset('brand',fs.readFileSync(path.join('public','brand-logo-compact.webp')),'webp');
  const loginPath = path.join(output,'index.html');
  if (fs.existsSync(loginPath)) {
    let login=fs.readFileSync(loginPath,'utf8').replaceAll('/brand-logo.png',brand);
    const links=/<link rel="stylesheet" href="\/([\w.-]+\.css)(?:\?[^"]*)?">/g;
    const files=Array.from(login.matchAll(links),m=>m[1]);
    if(files.length){
      const url=asset('login',(await Promise.all(files.map(stylesheet))).join('\n'),'css');
      let first=true;
      login=login.replace(links,()=>{if(!first)return '';first=false;return '<link rel="stylesheet" href="'+url+'">'});
    }
    // Start only the public script download during authentication. Never run it here.
    login=login.replace("try{const r=await fetch('/api/gryn/login'",`try{if(!document.getElementById('warm-core')){const link=document.createElement('link');link.id='warm-core';link.rel='modulepreload';link.fetchPriority='low';link.href='${core}';document.head.append(link)}const r=await fetch('/api/gryn/login'`);
    fs.writeFileSync(loginPath,login);
  }
  const styles = new Map();
  for (const name of ['dashboard.html', 'staff.html']) {
    const out = path.join(output, name);
    let html = fs.readFileSync(out, 'utf8').replaceAll('/brand-logo.png',brand);
    const links = /<link rel="stylesheet" href="\/?([\w.-]+\.css)(?:\?[^"]*)?">/g;
    const files = [...new Set([...html.matchAll(links)].map((m) => m[1]))];
    await Promise.all(
      files
        .filter((f) => f !== 'mailbox.css' && !styles.has(f))
        .map(async (file) => {
          styles.set(file, await stylesheet(file));
        }),
    );
    // Keep cascade order, including night mode and media rules, across both portals.
    const seen = new Set();
    html = html.replace(links, (_, file) => {
      if (file === 'mailbox.css' || seen.has(file)) return '';
      seen.add(file);
      return '';
    });
    const css=asset('base',[...seen].map(file=>styles.get(file)).join('\n'),'css');
    html=html.replace('</head>','<link rel="stylesheet" href="'+css+'"><link rel="modulepreload" href="'+core+'"></head>');
    const entry = /import\('\.\/portal\.mjs[^']*'\)\.catch/;
    if (!entry.test(html)) throw Error('Missing dashboard entry point in ' + name);
    html = html
      .replace(/<link rel="modulepreload" href="\/portal\.mjs[^"]*">/g, '')
      .replace('<script type="module" src="/document-sharing.mjs"></script>', '')
      .replace(entry, () => "import('"+core+"').catch");
    if (!seen.has('workspace.css') || !seen.has('portal.css') || !html.includes(core))
      throw Error('Missing core styles');
    fs.writeFileSync(out, html);
    console.log(
      name,
      Object.keys(bundle.metafile.inputs).length,
      'core modules,',
      urls.size,
      'optional bundles,',
      Buffer.byteLength(html),
      'bytes',
    );
  }
}
