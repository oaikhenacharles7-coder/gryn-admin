// The production files are changed only in the disposable CI checkout.
// A QA shell cannot navigate to live CRM. Debugging is not enabled in release binaries.
import fs from 'node:fs';
const url='http://localhost:8765';
function edit(file,transform){let source=fs.readFileSync(file,'utf8'),next=transform(source);if(next===source)throw Error('QA patch did not apply: '+file);fs.writeFileSync(file,next);}
if(process.argv[2]==='windows'){
 edit('native/windows/Program.cs',s=>s.replace('https://gryn-admin-cyan.vercel.app',url)
 .replace('u.Scheme == "https" && u.Host == "gryn-admin-cyan.vercel.app" && u.Port == 443','u.Scheme == "http" && u.Host == "localhost" && u.Port == 8765')
 .replace('core.Settings.AreDevToolsEnabled=false','core.Settings.AreDevToolsEnabled=true'));
}else if(process.argv[2]==='android'){
 edit('native/android/app/src/main/java/com/grynindex/crm/MainActivity.java',s=>s.replace('https://gryn-admin-cyan.vercel.app',url)
 .replace('"https".equals(u.getScheme())&&"gryn-admin-cyan.vercel.app".equalsIgnoreCase(u.getHost())&&(u.getPort()==-1||u.getPort()==443)','"http".equals(u.getScheme())&&"localhost".equalsIgnoreCase(u.getHost())&&u.getPort()==8765')
 .replace('web=new WebView(this);','WebView.setWebContentsDebuggingEnabled(true);web=new WebView(this);'));
 edit('native/android/app/src/main/AndroidManifest.xml',s=>s.includes('android:usesCleartextTraffic="false"')?s.replace('android:usesCleartextTraffic="false"','android:usesCleartextTraffic="true"'):s.replace('<application ','<application android:usesCleartextTraffic="true" '));
}else throw Error('Specify Windows or Android');
