using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Diagnostics;
using System.Text.Json;
using System.Windows.Forms;

static class Program {
 const string Home = "https://gryn-admin-cyan.vercel.app";
 const string Version = "1.0.3";
 static bool Trusted(string value) => Uri.TryCreate(value, UriKind.Absolute, out var u) && u.Scheme == "https" && u.Host == "gryn-admin-cyan.vercel.app" && u.Port == 443 && u.UserInfo.Length == 0;
 static void External(string url) {
  if (Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme == "https" && u.UserInfo.Length == 0 &&
     MessageBox.Show("Open this link in your browser?\n"+u.Host,"GII CRM",MessageBoxButtons.YesNo)==DialogResult.Yes)
   Process.Start(new ProcessStartInfo(u.AbsoluteUri){UseShellExecute=true});
 }
 static string LaunchTarget(string[] args) {
  if(args.Length!=1||!Uri.TryCreate(args[0],UriKind.Absolute,out var uri)||uri.Scheme!="giicrm"||uri.Host!="open"||uri.UserInfo.Length!=0||!uri.IsDefaultPort)return Home+"/";
  var route=uri.AbsolutePath.Trim('/');
  if(!new[]{"dashboard","leads","applications","chat","visa","payments","tasks","notifications","reports","email","staff","enquiries"}.Contains(route))return Home+"/";
  return Home+(uri.Query=="?portal=staff"?"/staff.html":"/dashboard.html")+"#"+route;
 }
 [STAThread] static void Main(string[] args) {
  if (args.Contains("--self-test")) { Environment.ExitCode=Trusted(Home)&&!Trusted("http://gryn-admin-cyan.vercel.app")&&!Trusted(Home+".evil.net")&&!Trusted("https://evil.net@gryn-admin-cyan.vercel.app")&&LaunchTarget(new[]{"giicrm://open/chat"})==Home+"/dashboard.html#chat"&&LaunchTarget(new[]{"giicrm://evil/chat"})==Home+"/"&&LaunchTarget(new[]{"giicrm://open/invalid"})==Home+"/"?0:1; return; }
  ApplicationConfiguration.Initialize();
  using var form=new Form{Text="GII CRM — Admin & Staff",Width=1360,Height=850,MinimumSize=new(360,500),StartPosition=FormStartPosition.CenterScreen};
  form.Icon = System.Drawing.Icon.ExtractAssociatedIcon(Application.ExecutablePath);
  using var view=new WebView2{Dock=DockStyle.Fill};
  var toolbar=new ToolStrip{Dock=DockStyle.Top,GripStyle=ToolStripGripStyle.Hidden};
  toolbar.Items.Add("Home",null,(_,_)=>view.CoreWebView2?.Navigate(Home+"/"));
  toolbar.Items.Add("Refresh",null,(_,_)=>view.CoreWebView2?.Reload());
  toolbar.Items.Add("Check for updates",null,async (_,_)=>await CheckUpdates(form,true));
  form.Controls.Add(view); form.Controls.Add(toolbar);
  form.Shown+=async (_,_)=>{
   try {
    var profile=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"GRYN CRM","WebView");
    await view.EnsureCoreWebView2Async(await CoreWebView2Environment.CreateAsync(null,profile));
    var core=view.CoreWebView2;
    core.Settings.UserAgent += " GRYNCRM/"+Version+" (Windows)";
    core.Settings.AreDevToolsEnabled=false;
    core.Settings.AreHostObjectsAllowed=false;
    core.Settings.IsWebMessageEnabled=false;
    core.NavigationStarting+=(_,e)=>{if(!Trusted(e.Uri)){e.Cancel=true;if(e.IsUserInitiated)External(e.Uri);}};
    core.NewWindowRequested+=(_,e)=>{e.Handled=true;if(e.IsUserInitiated){if(Trusted(e.Uri))core.Navigate(e.Uri);else External(e.Uri);}};
    core.Navigate(LaunchTarget(args));

   } catch(Exception) { MessageBox.Show("Unable to start GII CRM. Check your internet connection and install Microsoft Edge WebView2 Runtime if missing.","GII CRM"); }
  };
  Application.Run(form);
 }
 static async Task CheckUpdates(Form form,bool manual){
  try {
   using var client=new HttpClient(new HttpClientHandler{AllowAutoRedirect=false}){Timeout=TimeSpan.FromSeconds(12)};
   using var response=await client.GetAsync(Home+"/native-release.json");
   response.EnsureSuccessStatusCode();
   using var json=JsonDocument.Parse(await response.Content.ReadAsStringAsync());
   var release=json.RootElement.GetProperty("windows");
   var newer=release.GetProperty("version").GetString();
   if(System.Version.TryParse(newer,out var v)&&v>System.Version.Parse(Version)&&release.GetProperty("published").GetBoolean()&&release.TryGetProperty("signingVerified",out var signed)&&signed.ValueKind==JsonValueKind.True) {
    if(MessageBox.Show("GII CRM "+newer+" is available. Review the official download page?","GII CRM update",MessageBoxButtons.YesNo)==DialogResult.Yes)
     Process.Start(new ProcessStartInfo(Home+"/install.html?platform=windows&installed="+Version){UseShellExecute=true});
   } else if(manual)MessageBox.Show("Installed version "+Version+". No newer verified, published Windows release.","GII CRM");
  } catch {if(manual)MessageBox.Show("Update check unavailable. Please try again later.","GII CRM");}
 }
}

