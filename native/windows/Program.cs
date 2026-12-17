using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Drawing;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("链序")]
[assembly: AssemblyProduct("链序")]
[assembly: AssemblyVersion("2.15.1.0")]
[assembly: AssemblyFileVersion("2.15.1.0")]

internal static class Program {
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)] static extern bool SetDllDirectory(string value);
    internal static string Option(string[] args,string key){int at=Array.IndexOf(args,key);return at>=0&&at+1<args.Length?args[at+1]:null;}
    [STAThread] static void Main(string[] args) {
        string selfTest=Option(args,"--self-test-root");
        try {
            Application.EnableVisualStyles();Application.SetCompatibleTextRenderingDefault(false);
            string root=selfTest==null?Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Corange","Lianxu2"):Path.GetFullPath(selfTest);
            HostText.Load(root);Directory.CreateDirectory(Path.Combine(root,"lib"));Directory.CreateDirectory(Path.Combine(root,"www"));
            foreach(string name in new[]{"Microsoft.Web.WebView2.Core.dll","Microsoft.Web.WebView2.WinForms.dll","WebView2Loader.dll"})Extract(name,Path.Combine(root,"lib",name));
            foreach(string name in new[]{"index.html","icon.svg"})Extract(name,Path.Combine(root,"www",name));
            SetDllDirectory(Path.Combine(root,"lib"));
            AppDomain.CurrentDomain.AssemblyResolve+=delegate(object sender,ResolveEventArgs e){string file=Path.Combine(root,"lib",new AssemblyName(e.Name).Name+".dll");return File.Exists(file)?Assembly.LoadFrom(file):null;};
            Run(root,selfTest!=null);
        } catch(Exception error) {
            if(selfTest!=null){Directory.CreateDirectory(selfTest);File.WriteAllText(Path.Combine(selfTest,"host-error.txt"),error.ToString(),Encoding.UTF8);}
            else MessageBox.Show(HostText.Pick("无法打开链序：\n","Could not open lianxu:\n")+error.Message,HostText.Name,MessageBoxButtons.OK,MessageBoxIcon.Error);
            Environment.ExitCode=1;
        }
    }
    static void Extract(string resource,string target){using(var source=Assembly.GetExecutingAssembly().GetManifestResourceStream(resource)){if(source==null)throw new Exception(HostText.Pick("缺少应用资源：","Missing app resource: ")+resource);using(var data=new MemoryStream()){source.CopyTo(data);byte[] bytes=data.ToArray();if(File.Exists(target)&&File.ReadAllBytes(target).SequenceEqual(bytes))return;File.WriteAllBytes(target,bytes);}}}
    [MethodImpl(MethodImplOptions.NoInlining)] static void Run(string root,bool test){Application.Run(new LianxuWindow(root,test));}
}
// The page decides the language; its last choice is kept for the next start.
internal static class HostText {
    static bool english=!System.Globalization.CultureInfo.CurrentUICulture.Name.StartsWith("zh",StringComparison.OrdinalIgnoreCase);static string file;
    internal static string Name{get{return Pick("链序","lianxu");}}
    internal static string Pick(string chinese,string other){return english?other:chinese;}
    internal static void Load(string root){file=Path.Combine(root,"language.txt");try{if(File.Exists(file))english=File.ReadAllText(file).Trim()=="en";}catch(IOException){}}
    internal static void Save(string value){if(value!="zh"&&value!="en")return;english=value=="en";try{if(file!=null&&(!File.Exists(file)||File.ReadAllText(file).Trim()!=value))File.WriteAllText(file,value);}catch(IOException){}catch(UnauthorizedAccessException){}}
}
internal sealed class LianxuWindow:Form {
    const string Origin="https://app.lianxu2.local/";
    readonly string root;readonly bool test;readonly WebView2 view;readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=360*1024*1024};readonly LocalSyncTransport lan;
    internal LianxuWindow(string root,bool test){
        this.root=root;this.test=test;json.MaxJsonLength=384*1024*1024;
        Text=HostText.Name;Size=new Size(1320,930);MinimumSize=new Size(760,600);StartPosition=FormStartPosition.CenterScreen;BackColor=Color.FromArgb(245,245,240);
        using(var resource=Assembly.GetExecutingAssembly().GetManifestResourceStream("app.ico")){if(resource!=null)Icon=new Icon(resource);}
        view=new WebView2();view.Dock=DockStyle.Fill;view.DefaultBackgroundColor=BackColor;Controls.Add(view);lan=new LocalSyncTransport((kind,detail)=>{if(!IsDisposed&&IsHandleCreated)BeginInvoke(new Action(()=>{if(view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type="sync-native",kind=kind,detail=detail}));}));});
        if(test){ShowInTaskbar=false;StartPosition=FormStartPosition.Manual;Location=new Point(-15000,-15000);}
        FormClosed+=delegate{lan.Dispose();view.Dispose();};
    }
    protected override async void OnShown(EventArgs args){
        base.OnShown(args);
        try{
            var options=new CoreWebView2EnvironmentOptions();options.AdditionalBrowserArguments="--disable-background-networking";
            var environment=await CoreWebView2Environment.CreateAsync(null,Path.Combine(root,"profile"),options);await view.EnsureCoreWebView2Async(environment);
            view.CoreWebView2.SetVirtualHostNameToFolderMapping("app.lianxu2.local",Path.Combine(root,"www"),CoreWebView2HostResourceAccessKind.DenyCors);
            view.CoreWebView2.Settings.IsStatusBarEnabled=false;view.CoreWebView2.Settings.AreDevToolsEnabled=false;
            view.CoreWebView2.PermissionRequested+=delegate(object sender,CoreWebView2PermissionRequestedEventArgs e){e.State=CoreWebView2PermissionState.Deny;};
            view.CoreWebView2.NavigationStarting+=delegate(object sender,CoreWebView2NavigationStartingEventArgs e){if(!e.Uri.StartsWith(Origin,StringComparison.OrdinalIgnoreCase))e.Cancel=true;};
            view.CoreWebView2.NewWindowRequested+=delegate(object sender,CoreWebView2NewWindowRequestedEventArgs e){e.Handled=true;if(e.Uri=="https://www.zhihu.com/question/19888447/answer/1930799480401293785"||e.Uri=="https://github.com/KenXiao1/momentum")System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(e.Uri){UseShellExecute=true});};
            view.CoreWebView2.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            view.CoreWebView2.WebResourceRequested+=delegate(object sender,CoreWebView2WebResourceRequestedEventArgs e){if(!e.Request.Uri.StartsWith(Origin,StringComparison.OrdinalIgnoreCase)&&!e.Request.Uri.StartsWith("data:")&&!e.Request.Uri.StartsWith("blob:"))e.Response=environment.CreateWebResourceResponse(new MemoryStream(),403,"Local app","");};
            view.CoreWebView2.WebMessageReceived+=OnMessage;
            view.CoreWebView2.NavigationCompleted+=async delegate(object sender,CoreWebView2NavigationCompletedEventArgs e){
                if(!test)return;
                try {
                    for(int attempt=0;attempt<100;attempt++){if("true"==await view.CoreWebView2.ExecuteScriptAsync("!!(document.body&&document.body.dataset.ready==='true')"))break;await System.Threading.Tasks.Task.Delay(100);}
                    string report=await view.CoreWebView2.ExecuteScriptAsync("JSON.stringify({ready:document.body.dataset.ready==='true',title:document.title,heading:document.querySelector('h1')&&document.querySelector('h1').textContent,chainSelector:!!document.getElementById('focus-chain'),controls:document.querySelectorAll('button').length,storageAvailable:typeof localStorage==='object',width:document.documentElement.clientWidth,overflow:document.documentElement.scrollWidth>document.documentElement.clientWidth,verticalOverflow:document.documentElement.scrollHeight>document.documentElement.clientHeight,mainHeight:document.querySelector('main').clientHeight,mainScroll:document.querySelector('main').scrollHeight,focusHeight:document.querySelector('.focus-page').clientHeight,focusScroll:document.querySelector('.focus-page').scrollHeight,statsVisible:document.querySelector('.summary-strip').getBoundingClientRect().top>=0,primaryVisible:Array.from(document.querySelectorAll('.focus-actions button')).every(b=>b.getBoundingClientRect().bottom<=document.documentElement.clientHeight&&b.getBoundingClientRect().top>=0)})");
                    string decoded=json.Deserialize<string>(report);File.WriteAllText(Path.Combine(root,"render-report.json"),decoded,Encoding.UTF8);
                    var result=json.Deserialize<Dictionary<string,object>>(decoded);if(!result.ContainsKey("ready")||!Convert.ToBoolean(result["ready"])||!Convert.ToBoolean(result["statsVisible"])||Convert.ToDouble(result["focusScroll"])>Convert.ToDouble(result["focusHeight"]))Environment.ExitCode=2;
                }catch(Exception error){File.WriteAllText(Path.Combine(root,"host-error.txt"),error.ToString(),Encoding.UTF8);Environment.ExitCode=3;}finally{Close();}
            };
            view.Source=new Uri(Origin+"index.html");
            if(test){var timeout=new System.Windows.Forms.Timer();timeout.Interval=25000;timeout.Tick+=delegate{timeout.Stop();File.WriteAllText(Path.Combine(root,"timeout.txt"),"WebView startup timed out",Encoding.UTF8);Environment.ExitCode=4;Close();};timeout.Start();}
        }catch(Exception error){File.WriteAllText(Path.Combine(root,"host-error.txt"),error.ToString(),Encoding.UTF8);if(test){Environment.ExitCode=1;Close();}else MessageBox.Show(HostText.Pick("链序需要 Microsoft Edge WebView2 网页运行组件。\n","lianxu needs the Microsoft Edge WebView2 runtime.\n")+error.Message,HostText.Name);}
    }
    void Reply(string message){view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type="backup-result",message=message}));}
    void OnMessage(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        if(!e.Source.StartsWith(Origin,StringComparison.OrdinalIgnoreCase))return;
        try{
            if(e.WebMessageAsJson.Length>360*1024*1024)throw new Exception(HostText.Pick("文件过大","The file is too large"));
            var value=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            string kind=value.ContainsKey("type")?Convert.ToString(value["type"]):"";
            if(kind=="sync-native"){string id=Convert.ToString(value["id"]);try{string action=Convert.ToString(value["action"]);object result=new{};if(action=="start")result=lan.Start((Dictionary<string,object>)value["config"]);else if(action=="stop")lan.Stop();else if(action=="reply")lan.Reply(Convert.ToString(value["requestId"]),Convert.ToString(value["body"]));else if(action=="request"){lan.Request(id,Convert.ToString(value["host"]),Convert.ToInt32(value["port"]),Convert.ToString(value["epoch"]),Convert.ToString(value["body"]));return;}else throw new Exception(HostText.Pick("未知同步操作","Unknown sync action"));view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type="sync-native",kind="response",detail=new{id=id,result=result}}));}catch(Exception failure){view.CoreWebView2.PostWebMessageAsJson(json.Serialize(new{type="sync-native",kind="response",detail=new{id=id,error=failure.Message}}));}return;}
            if(kind=="language"){HostText.Save(Convert.ToString(value["value"]));Text=HostText.Name;return;}
            if(kind!="exportBackup"&&kind!="exportFile")return;
            string name=Path.GetFileName(Convert.ToString(value["name"])),extension="json",filter=HostText.Pick("JSON 备份|*.json","JSON backup|*.json");byte[] bytes;
            if(kind=="exportBackup")bytes=new UTF8Encoding(false).GetBytes(Convert.ToString(value["contents"]));
            else {string mime=Convert.ToString(value["mime"]);if(mime=="image/png"){extension="png";filter=HostText.Pick("PNG 图片|*.png","PNG image|*.png");}else if(mime=="image/svg+xml"){extension="svg";filter=HostText.Pick("SVG 导图|*.svg","SVG image|*.svg");}else throw new Exception(HostText.Pick("不支持的文件类型","Unsupported file type"));bytes=Convert.FromBase64String(Convert.ToString(value["base64"]));}
            if(bytes.Length>256*1024*1024)throw new Exception(HostText.Pick("文件超过256MB","The file is larger than 256 MB"));
            if(!name.EndsWith("."+extension,StringComparison.OrdinalIgnoreCase))name=HostText.Pick("链序_导出.","lianxu_export.")+extension;
            using(var chooser=new SaveFileDialog()){
                chooser.Title=HostText.Pick("保存链序文件","Save lianxu file");chooser.FileName=name;chooser.Filter=filter;chooser.DefaultExt=extension;chooser.AddExtension=true;
                if(chooser.ShowDialog(this)!=DialogResult.OK){Reply(HostText.Pick("已取消保存，数据仍在本机","Not saved. Your data is still on this device"));return;}
                using(var stream=new FileStream(chooser.FileName,FileMode.CreateNew,FileAccess.Write,FileShare.None)){stream.Write(bytes,0,bytes.Length);stream.Flush(true);}
            }
            Reply(HostText.Pick("备份已保存到你选择的位置","Saved to the place you chose"));
        }catch(Exception error){Reply(HostText.Pick("未保存备份：","Not saved: ")+error.Message+HostText.Pick("；若文件已存在，请换一个新文件名。",". If the file already exists, use a new name."));}
    }
}
