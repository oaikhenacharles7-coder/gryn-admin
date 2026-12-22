import fs from 'node:fs';
fs.rmSync('.vercel/output',{recursive:true,force:true});fs.mkdirSync('.vercel/output/static',{recursive:true});fs.copyFileSync('public/v2-lab.html','.vercel/output/static/index.html');fs.copyFileSync('public/v2-lab.html','.vercel/output/static/v2-lab.html');fs.writeFileSync('.vercel/output/config.json',JSON.stringify({version:3,routes:[{src:'^/api/.*$',status:503},{handle:'filesystem'},{src:'^/.*$',status:404}]}));
console.log('2.0 lab static-only: no API routes or production workspace assets');
