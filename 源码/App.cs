using System;
using System.Drawing;
using System.IO;
using System.Text;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Web.WebView2.Core;

class Window : Form {
    readonly WebView2 desk = new WebView2(), list = new WebView2(), detail = new WebView2();
    readonly Panel site = new Panel();
    readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 16000000 };
    readonly string dir;
    readonly bool test;
    bool demo=true, busy;
    string testDir, demoPage;
    WebView2 active;
    void Log(string text){if(test)File.AppendAllText(Path.Combine(testDir,"trace.txt"),text+Environment.NewLine);}
    static string Read(string name){
        using(var r=new StreamReader(Assembly.GetExecutingAssembly().GetManifestResourceStream(name))) return r.ReadToEnd();
    }
    [STAThread] static void Main(string[] args) {
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new Window(args));
    }
    Window(string[] args){
        test=args.Length==2 && args[0]=="--self-test";
        if(test) testDir=Path.GetFullPath(args[1]);
        dir=test?testDir:Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"ZhugangDesk");
        Text="逐岗  ·  BOSS 直聘投递助手     |     本地版 1.1";
        BackColor=Color.FromArgb(245,248,250);
        MinimumSize=new Size(940,630);
        Size=new Size(1420,910);
        StartPosition=FormStartPosition.CenterScreen;
        if(test){ShowInTaskbar=false;Opacity=0;StartPosition=FormStartPosition.Manual;Location=new Point(0,0);}
        else WindowState=FormWindowState.Maximized;
        Controls.Add(site); Controls.Add(desk);
        site.Controls.Add(detail); site.Controls.Add(list);
        detail.Dock=list.Dock=DockStyle.Fill; active=list;
        Resize+=(s,e)=>LayoutViews();
        Shown+=Init;
        FormClosing+=(s,e)=>{if(!test && busy && MessageBox.Show("关闭会停止后续操作，已经发起的沟通无法撤回。仍要关闭吗？","逐岗",MessageBoxButtons.YesNo)!=DialogResult.Yes)e.Cancel=true;};
    }
    void LayoutViews(){
        if(WindowState==FormWindowState.Minimized)return;
        float d;
        using(Graphics g=CreateGraphics())d=g.DpiX/96f;
        int width=ClientSize.Width, h=ClientSize.Height;
        int w=(int)Math.Min(width*.46,Math.Max(395*d,Math.Min(width*.345,520*d)));
        desk.SetBounds(0,0,w,h); site.SetBounds(w,0,width-w,h);
        desk.ZoomFactor=Math.Min(1.0,w/(392.0*d));
        list.ZoomFactor=detail.ZoomFactor=Math.Min(1.0,Math.Max(.55,(width-w)/(d*(demo?870:1220))));
    }
    static bool Allowed(string url){
        Uri uri;
        return Uri.TryCreate(url,UriKind.Absolute,out uri) && uri.Scheme=="https" && uri.IsDefaultPort &&
            (uri.Host=="www.zhipin.com"||uri.Host=="zhipin.com"||uri.Host.EndsWith(".zhipin.com",StringComparison.OrdinalIgnoreCase));
    }
    void ShowView(WebView2 view){active=view;view.BringToFront();}
    async void Init(object sender,EventArgs a){
        try{
            Directory.CreateDirectory(dir);
            if(test){
                var timeout=new Timer { Interval=45000 };
                timeout.Tick+=(s,e)=>{timeout.Stop();Fail("test timeout");};
                timeout.Start();
            }
            Log("init");
            LayoutViews();
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(dir,"Web"));
            foreach(var v in new[]{list,detail,desk}){
                await v.EnsureCoreWebView2Async(env);
                Log("created");
                var core=v.CoreWebView2;
                core.Settings.AreHostObjectsAllowed=false;
                core.Settings.AreDevToolsEnabled=false;
                core.Settings.IsWebMessageEnabled=(v==desk);
                core.Settings.AreDefaultContextMenusEnabled=(v!=desk);
                core.Settings.AreBrowserAcceleratorKeysEnabled=(v!=desk);
                core.Settings.IsZoomControlEnabled=(v!=desk);
                core.Settings.IsPasswordAutosaveEnabled=false;
                core.Settings.IsGeneralAutofillEnabled=false;
                core.NavigationStarting+=(s,e)=>{
                    Log("nav "+e.Uri.Substring(0,Math.Min(e.Uri.Length,48)));
                    if(!e.IsUserInitiated && !e.IsRedirected && (v==desk||demo) && e.Uri.StartsWith("data:text/html;charset=utf-8;base64,"))return;
                    if(e.Uri!="about:blank" && (v==desk||demo||test||!Allowed(e.Uri)))e.Cancel=true;
                };
                if(v!=desk)v.NavigationCompleted+=(s,e)=>{
                    if(!demo&&!test&&!e.IsSuccess&&e.WebErrorStatus!=CoreWebView2WebErrorStatus.OperationCanceled&&desk.CoreWebView2!=null)
                        desk.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {notice="网站未能加载，请刷新或改用随附的浏览器侧栏版。"}));
                };
                core.NewWindowRequested+=(s,e)=>{
                    e.Handled=true;
                    if(v!=desk&&!demo&&!test&&Allowed(e.Uri)&&!busy){ShowView(detail); detail.CoreWebView2.Navigate(e.Uri);}
                };
                core.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
            }
            demoPage=Read("demo.html");
            ShowView(list);
            list.NavigateToString(demoPage);
            desk.CoreWebView2.WebMessageReceived+=Message;
            if(test)desk.NavigationCompleted+=async(s,e)=>{
                Log("loaded "+e.IsSuccess+" "+e.WebErrorStatus);
                Log(await desk.ExecuteScriptAsync("JSON.stringify([location.href.slice(0,100),typeof boot,document.body?.innerText.slice(0,400)])"));
            };
            desk.NavigateToString(Read("desk.html").Replace("/*LOGIC*/",Read("logic.js")).Replace("/*APP*/",Read("app.js")).Replace("/*TEST*/",test?Read("tests.js"):""));
            LayoutViews();
        }catch(Exception ex){Fail(ex.ToString());}
    }
    void Fail(string error){
        if(test) File.WriteAllText(Path.Combine(testDir,"error.txt"),error);
        else MessageBox.Show("无法启动，请检查 Microsoft Edge WebView2 运行时和本地数据目录。\n"+error,"逐岗");
        Close();
    }
    async Task Snapshot(WebView2 v,string name){
        using(var file=File.Create(Path.Combine(testDir,name+".png")))
            await v.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,file);
    }
    async void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e){
        Log("from "+e.Source.Substring(0,Math.Min(e.Source.Length,45))+" "+e.WebMessageAsJson.Substring(0,Math.Min(e.WebMessageAsJson.Length,65)));
        if(e.Source!="about:blank")return;
        object value=null;
        string error=null;
        int id=0;
        try{
            var msg=json.Deserialize<Dictionary<string,object>>(e.WebMessageAsJson);
            id=(int)msg["id"];
            string cmd=(string)msg["cmd"], arg=(string)msg["arg"]??"";
            string path=Path.Combine(dir,"records.json");
            switch(cmd){
                case "load": value=File.Exists(path)?File.ReadAllText(path):"";break;
                case "save":
                    if(arg.Length>7000000)throw new Exception("数据过多，请先导出记录。");
                    File.WriteAllText(path+".new",arg,Encoding.UTF8);
                    if(File.Exists(path))File.Replace(path+".new",path,null);else File.Move(path+".new",path);
                    break;
                case "busy": busy=arg=="1";break;
                case "search":
                    if(busy||test)break;
                    if(demo)detail.NavigateToString("<html></html>");
                    demo=false; LayoutViews(); ShowView(list);
                    list.CoreWebView2.Navigate("https://www.zhipin.com/web/geek/jobs"+(arg==""?"":"?query="+Uri.EscapeDataString(arg)));
                    break;
                case "demo":
                    if(busy)break;
                    demo=true;LayoutViews();ShowView(list);list.NavigateToString(demoPage);detail.NavigateToString("<html></html>");break;
                case "list": ShowView(list);break;
                case "back": if(active.CanGoBack&&!demo)active.GoBack();else ShowView(list);break;
                case "refresh": if(demo)list.NavigateToString(demoPage);else active.Reload();break;
                case "detail":
                    if(!Allowed(arg)||new Uri(arg).Host!="www.zhipin.com"||!new Uri(arg).AbsolutePath.StartsWith("/job_detail/"))throw new Exception("职位链接无效");
                    ShowView(detail);
                    if(demo)detail.NavigateToString(demoPage.Replace("/*DETAIL*/","show("+json.Serialize(new Uri(arg).AbsolutePath)+");"));
                    else if(!test)detail.CoreWebView2.Navigate(arg);
                    break;
                case "scan": case "inspect": case "click": case "verify":
                    var target=cmd=="scan"?active:detail;
                    if(cmd=="click"&&!busy)throw new Exception("尚未确认");
                    if(!demo && !Allowed(target.CoreWebView2.Source)){value=null;break;}
                    string script="("+Read("driver.js")+")("+json.Serialize(cmd)+","+json.Serialize(arg)+","+(demo?"true":"false")+")";
                    var result=await target.ExecuteScriptAsync(script);
                    value=json.DeserializeObject(result);
                    break;
                case "clip": Clipboard.SetText(arg);break;
                case "export":
                    if(test){File.WriteAllText(Path.Combine(testDir,"out.csv"),arg,new UTF8Encoding(true));value=true;break;}
                    using(var dialog=new SaveFileDialog{Filter="Excel 可打开的 CSV|*.csv",FileName="逐岗记录_"+DateTime.Now.ToString("yyyyMMdd_HHmm")+".csv"}){
                        if(dialog.ShowDialog(this)==DialogResult.OK){File.WriteAllText(dialog.FileName,arg,new UTF8Encoding(true));value=true;}
                    }
                    break;
                case "testshot": if(test){await Snapshot(desk,"desk"+id);await Snapshot(active,"site"+id);}break;
                case "done": if(test){File.WriteAllText(Path.Combine(testDir,"result.txt"),arg);Close();return;}break;
            }
        }catch(Exception ex){error=ex.Message;}
        if(!IsDisposed && desk.CoreWebView2!=null)desk.CoreWebView2.PostWebMessageAsJson(json.Serialize(new {id=id,value=value,error=error}));
    }
}
