// The production files are changed only in the disposable CI checkout.
// A QA shell cannot navigate to live CRM. Debugging is not enabled in release binaries.
import fs from 'node:fs';
const url='http://localhost:8765';
function edit(file,transform){let source=fs.readFileSync(file,'utf8'),next=transform(source);if(next===source)throw Error('QA patch did not apply: '+file);fs.writeFileSync(file,next);}
if(process.argv[2]==='windows'){
 edit('native/windows/Program.cs',s=>s.replace('https://gryn-admin-cyan.vercel.app',url)
 .replace('u.Scheme == "https" && u.Host == "gryn-admin-cyan.vercel.app" && u.Port == 443','u.Scheme == "http" && u.Host == "localhost" && u.Port == 8765')
 .replace('core.Settings.AreDevToolsEnabled=false','core.Settings.AreDevToolsEnabled=true')
 .replace('await view.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null,profile));',
 'File.AppendAllText("qa-webview-diagnostics.txt", "Runtime: "+CoreWebView2Environment.GetAvailableBrowserVersionString()+Environment.NewLine); await view.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null,Path.Combine(Environment.CurrentDirectory,"qa-webview-profile"),new CoreWebView2EnvironmentOptions("--remote-debugging-port=9222 --remote-debugging-address=127.0.0.1")));File.AppendAllText("qa-webview-diagnostics.txt","WebView ready"+Environment.NewLine);')
 .replace('} catch(Exception) { MessageBox.Show("Unable to start GII CRM. Check your internet connection and install Microsoft Edge WebView2 Runtime if missing.","GII CRM"); }','} catch(Exception ex) { File.AppendAllText("qa-webview-diagnostics.txt",ex.ToString()); Application.Exit(); }'));
}else if(process.argv[2]==='android'){
 edit('native/android/app/src/main/java/com/grynindex/crm/MainActivity.java',s=>s.replace('https://gryn-admin-cyan.vercel.app',url)
 .replace('"https".equals(u.getScheme())&&"gryn-admin-cyan.vercel.app".equalsIgnoreCase(u.getHost())&&(u.getPort()==-1||u.getPort()==443)','"http".equals(u.getScheme())&&"localhost".equalsIgnoreCase(u.getHost())&&u.getPort()==8765')
 .replace('web=new WebView(this);','WebView.setWebContentsDebuggingEnabled(true);web=new WebView(this);'));
 edit('native/android/app/src/main/AndroidManifest.xml',s=>s.includes('android:usesCleartextTraffic="false"')?s.replace('android:usesCleartextTraffic="false"','android:usesCleartextTraffic="true"'):s.replace('<application ','<application android:usesCleartextTraffic="true" '));
}else throw Error('Specify Windows or Android');
