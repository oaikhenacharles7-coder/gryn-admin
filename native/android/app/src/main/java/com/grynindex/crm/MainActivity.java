package com.grynindex.crm;
import android.app.*;
import android.os.*;
import android.content.*;
import android.net.Uri;
import android.webkit.*;
import android.widget.*;
import android.view.*;
import java.net.URL;
import java.net.HttpURLConnection;
import org.json.JSONObject;
import java.io.*;
import java.nio.charset.StandardCharsets;

public class MainActivity extends Activity {
 static final String HOME="https://gryn-admin-cyan.vercel.app";
 private WebView web;
 private ValueCallback<Uri[]> files;
 private GeolocationPermissions.Callback pendingGeo; private String pendingOrigin;
 static boolean trusted(Uri u){return "https".equals(u.getScheme())&&"gryn-admin-cyan.vercel.app".equalsIgnoreCase(u.getHost())&&(u.getPort()==-1||u.getPort()==443)&&u.getUserInfo()==null;}
 void external(Uri u){if("https".equals(u.getScheme())&&u.getHost()!=null&&u.getUserInfo()==null)new AlertDialog.Builder(this).setTitle("Open external link?").setMessage(u.getHost()).setNegativeButton("Cancel",null).setPositiveButton("Open",(d,w)->{try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception e){Toast.makeText(this,"No browser available",Toast.LENGTH_SHORT).show();}}).show();}
 String launchTarget(Intent intent){Uri u=intent==null?null:intent.getData();if(u==null||!"giicrm".equals(u.getScheme())||!"open".equals(u.getHost())||u.getUserInfo()!=null||u.getPort()!=-1)return HOME+"/";String route=u.getPath();if(route==null)return HOME+"/";route=route.replaceFirst("^/","");if(!java.util.Arrays.asList("dashboard","leads","applications","chat","visa","payments","tasks","notifications","reports","email","staff","enquiries").contains(route))return HOME+"/";return HOME+("staff".equals(u.getQueryParameter("portal"))?"/staff.html":"/dashboard.html")+"#"+route;}
 @Override protected void onNewIntent(Intent intent){super.onNewIntent(intent);setIntent(intent);if(web!=null)web.loadUrl(launchTarget(intent));}
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  web=new WebView(this);
  LinearLayout layout=new LinearLayout(this);layout.setOrientation(LinearLayout.VERTICAL);
  layout.setOnApplyWindowInsetsListener((v,i)->{if(Build.VERSION.SDK_INT>=30){android.graphics.Insets in=i.getInsets(WindowInsets.Type.systemBars());v.setPadding(in.left,in.top,in.right,in.bottom);}return i;});
  TextView brand=new TextView(this);brand.setText("GII CRM");brand.setTextSize(18);brand.setTextColor(android.graphics.Color.WHITE);brand.setBackgroundColor(0xff421f68);brand.setGravity(Gravity.CENTER);brand.setPadding(0,8,0,8);layout.addView(brand);
  LinearLayout bar=new LinearLayout(this); Button home=new Button(this);home.setText("Home");home.setOnClickListener(v->web.loadUrl(HOME));bar.addView(home,new LinearLayout.LayoutParams(0,-2,1));
  Button refresh=new Button(this);refresh.setText("Refresh");refresh.setOnClickListener(v->web.reload());bar.addView(refresh,new LinearLayout.LayoutParams(0,-2,1));
  Button version=new Button(this);version.setText("Check updates");version.setOnClickListener(v->check(true));bar.addView(version,new LinearLayout.LayoutParams(0,-2,1));
  layout.addView(bar);layout.addView(web,new LinearLayout.LayoutParams(-1,0,1));setContentView(layout);
  WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setGeolocationEnabled(true);s.setDomStorageEnabled(true);s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);s.setSafeBrowsingEnabled(true);s.setUserAgentString(s.getUserAgentString()+" GRYNCRM/1.0.3 (Android)");
  CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
  web.setWebViewClient(new WebViewClient(){@Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){if(!r.isForMainFrame())return false;if(trusted(r.getUrl()))return false;if(r.hasGesture())external(r.getUrl());return true;}});
  web.setWebChromeClient(new WebChromeClient(){@Override public void onGeolocationPermissionsShowPrompt(String origin,GeolocationPermissions.Callback cb){if(!trusted(Uri.parse(origin))){cb.invoke(origin,false,false);return;}if(checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)==android.content.pm.PackageManager.PERMISSION_GRANTED){cb.invoke(origin,true,false);return;}if(pendingGeo!=null)pendingGeo.invoke(pendingOrigin,false,false);pendingOrigin=origin;pendingGeo=cb;requestPermissions(new String[]{android.Manifest.permission.ACCESS_COARSE_LOCATION},31);}@Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams p){if(files!=null)files.onReceiveValue(null);files=cb;try{startActivityForResult(p.createIntent(),20);}catch(Exception e){files.onReceiveValue(null);files=null;}return true;}});
  web.setDownloadListener((url,ua,disposition,mime,length)->{Uri u=Uri.parse(url);if(!trusted(u)){Toast.makeText(this,"This download requires the external browser or desktop app.",Toast.LENGTH_LONG).show();return;}new AlertDialog.Builder(this).setTitle("Download file?").setMessage("Save this CRM document to your device?").setNegativeButton("Cancel",null).setPositiveButton("Download",(d,w)->{try{DownloadManager.Request req=new DownloadManager.Request(u);req.addRequestHeader("User-Agent",ua);req.setMimeType(mime);req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);((DownloadManager)getSystemService(DOWNLOAD_SERVICE)).enqueue(req);}catch(Exception e){Toast.makeText(this,"Download unavailable",Toast.LENGTH_SHORT).show();}}).show();});
  web.loadUrl(launchTarget(getIntent()));
 }
 @Override public void onRequestPermissionsResult(int request,String[] permissions,int[] results){super.onRequestPermissionsResult(request,permissions,results);if(request==31&&pendingGeo!=null){pendingGeo.invoke(pendingOrigin,results.length>0&&results[0]==android.content.pm.PackageManager.PERMISSION_GRANTED,false);pendingGeo=null;pendingOrigin=null;}}
 @Override protected void onActivityResult(int r,int c,Intent data){super.onActivityResult(r,c,data);if(r==20&&files!=null){files.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(c,data));files=null;}}
 @Override public void onBackPressed(){if(web.canGoBack())web.goBack();else super.onBackPressed();}
 void check(boolean manual){new Thread(()->{try{
  HttpURLConnection c=(HttpURLConnection)new URL(HOME+"/native-release.json").openConnection();c.setConnectTimeout(12000);c.setReadTimeout(12000);c.setInstanceFollowRedirects(false);
  if(c.getResponseCode()!=200)throw new IOException("Update unavailable");
  byte[] data;try(InputStream in=c.getInputStream();ByteArrayOutputStream out=new ByteArrayOutputStream()){byte[] buf=new byte[4096];int n;while((n=in.read(buf))!=-1){out.write(buf,0,n);if(out.size()>65536)throw new IOException("Manifest too large");}data=out.toByteArray();}finally{c.disconnect();}
  JSONObject release=new JSONObject(new String(data,StandardCharsets.UTF_8)).getJSONObject("android");
  if(release.optBoolean("published",false)&&release.optBoolean("signingVerified",false)&&release.getInt("versionCode")>10003)runOnUiThread(()->new AlertDialog.Builder(this).setTitle("GII CRM update available").setMessage("Review the official download page to install the newer version.").setNegativeButton("Later",null).setPositiveButton("Review",(d,w)->external(Uri.parse(HOME+"/install.html?platform=android&installed=1.0.3"))).show());
  else if(manual)runOnUiThread(()->Toast.makeText(this,"Installed 1.0.3. No newer verified, published Android release",Toast.LENGTH_LONG).show());
 }catch(Exception e){if(manual)runOnUiThread(()->Toast.makeText(this,"Update check unavailable; try again later.",Toast.LENGTH_LONG).show());}}).start();}
}

