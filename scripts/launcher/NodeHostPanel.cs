using System;
using System.Collections.Generic;
using System.ComponentModel;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

// Node Host Panel launcher.
// Double-click starts the local manager, opens the panel and keeps a tray icon.
// Hover the tray icon to see CPU, memory and uptime.
static class Program
{
    const string Title = "EarthHost";
    const int DefaultPort = 3789;
    // Version of the app bundle embedded in the standalone exe (see TryBootstrapPortable).
    const string BundleVersion = "1.0.0";

    static string appDir;
    static string healthUrl;
    static string eventsUrl;
    static string panelUrl;
    static bool openBrowser = true;
    static bool useTray = true;
    static bool toastTest;
    static string statsTestPath;

    static NotifyIcon tray;
    static Form panelForm;
    static WebView2 panelWeb;
    static System.Windows.Forms.Timer tick;
    static DateTime startedAt = DateTime.Now;
    static ulong prevIdle, prevKernel, prevUser;
    static bool cpuPrimed;

    static string managerServerPath;
    static volatile bool offlineMode;
    static volatile bool healthBusy;
    static bool offlineNotified;
    static DateTime lastStartUtc = DateTime.MinValue;
    // Error events from the manager; -1 means "not read yet".
    static int lastEventId = -1;
    static volatile bool eventsBusy;

    // Shown inside the app window when the local manager is not reachable.
    // It replaces the browser error page, so the app keeps its own look.
    const string OfflineHtml = @"<!doctype html>
<html lang=""ar"" dir=""rtl""><head><meta charset=""utf-8""><title>EarthHost</title>
<style>
*{box-sizing:border-box}html,body{height:100%;margin:0}
body{background:radial-gradient(1000px 500px at 30% 0%,#0b3355 0%,#041526 55%,#020d18 100%);color:#f2f9ff;font-family:'Segoe UI',Tahoma,sans-serif;display:flex;align-items:center;justify-content:center}
.box{max-width:520px;padding:36px;text-align:center}
.brand{display:flex;align-items:center;justify-content:center;gap:10px;font-size:22px;font-weight:700;margin-bottom:24px}
.dot{width:14px;height:14px;border-radius:50%;background:#2fbf71;box-shadow:0 0 0 6px rgba(47,191,113,.18);animation:pulse 1.6s infinite}
@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(.8);opacity:.55}}
h1{font-size:26px;margin:0 0 10px}
p{color:#9cc0dc;font-size:16px;line-height:1.7;margin:0 0 24px}
button{background:#2fbf71;color:#041526;border:0;border-radius:12px;padding:12px 26px;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit}
button:hover{filter:brightness(1.08)}
button:disabled{opacity:.6;cursor:default}
</style></head>
<body><div class=""box"">
<div class=""brand""><span class=""dot""></span>EarthHost</div>
<h1>المدير المحلي متوقف</h1>
<p>EarthHost يعيد تشغيل المدير على هذا الجهاز الآن. ستفتح اللوحة تلقائياً بعد لحظات.</p>
<button id=""btn"">إعادة المحاولة الآن</button>
</div>
<script>
var b=document.getElementById('btn');
b.addEventListener('click',function(){b.disabled=true;b.textContent='جارٍ المحاولة…';try{window.chrome.webview.postMessage({type:'retry'});}catch(e){}setTimeout(function(){b.disabled=false;b.textContent='إعادة المحاولة الآن';},2500);});
</script></body></html>";

    [DllImport("user32.dll")]
    static extern bool SetForegroundWindow(IntPtr hWnd);

    [DllImport("user32.dll")]
    static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [STAThread]
    static int Main(string[] args)
    {
        appDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\');

        // Standalone build: when the app files are not next to the exe (for example the
        // exe was downloaded alone), extract the bundled app to LocalAppData and run it.
        if (!File.Exists(Path.Combine(appDir, "server.js")) && TryBootstrapPortable(args))
        {
            return 0;
        }

        for (int i = 0; i < args.Length; i++)
        {
            if (string.Equals(args[i], "--no-browser", StringComparison.OrdinalIgnoreCase))
            {
                openBrowser = false;
            }
            else if (string.Equals(args[i], "--no-tray", StringComparison.OrdinalIgnoreCase))
            {
                useTray = false;
            }
            else if (string.Equals(args[i], "--toast-test", StringComparison.OrdinalIgnoreCase))
            {
                toastTest = true;
                useTray = false;
                openBrowser = false;
            }
            else if (string.Equals(args[i], "--stats-test", StringComparison.OrdinalIgnoreCase) && i + 1 < args.Length)
            {
                statsTestPath = args[i + 1];
                useTray = false;
                openBrowser = false;
            }
        }

        if (toastTest)
        {
            Application.EnableVisualStyles();
            ToastForm.ShowToast("خطأ في CELESTIA BOT", "توقف غير متوقع (exit code 3).", ToolTipIcon.Error, null);
            System.Windows.Forms.Timer quitTimer = new System.Windows.Forms.Timer();
            quitTimer.Interval = 9000;
            quitTimer.Tick += delegate { quitTimer.Stop(); Application.Exit(); };
            quitTimer.Start();
            Application.Run();
            return 0;
        }

        if (statsTestPath != null)
        {
            CpuPercent();
            Thread.Sleep(600);
            string tip = BuildTip();
            File.WriteAllText(statsTestPath, tip, Encoding.UTF8);
            return 0;
        }

        string serverPath = Path.Combine(appDir, "server.js");
        if (!File.Exists(serverPath))
        {
            Fail("لم يُعثر على server.js بجانب الملف التنفيذي.\n\n" +
                 "ضع NodeHostPanel.exe داخل مجلد المشروع.\n\n" +
                 "المسار الحالي: " + appDir);
            return 1;
        }

        managerServerPath = serverPath;

        string configPath = ResolveConfigPath();
        int port = ReadPort(configPath);
        healthUrl = "http://127.0.0.1:" + port + "/api/health";
        eventsUrl = "http://127.0.0.1:" + port + "/api/events";
        panelUrl = "http://127.0.0.1:" + port + "/";

        if (useTray && !AcquireSingleInstance())
        {
            // Another copy is already running: bring its window to the front.
            SignalExistingInstance();
            return 0;
        }

        if (!IsHealthy())
        {
            string nodePath = FindNode();
            if (nodePath == null)
            {
                Fail("لم يُعثر على Node.js على هذا الجهاز.\n\n" +
                     "ثبّت Node.js 20 أو أحدث من nodejs.org ثم شغّل الملف مرة أخرى.");
                return 1;
            }

            if (!StartServer(nodePath, serverPath))
            {
                return 1;
            }

            bool ready = false;
            for (int i = 0; i < 60; i++)
            {
                Thread.Sleep(250);
                if (IsHealthy())
                {
                    ready = true;
                    break;
                }
            }

            if (!ready)
            {
                if (IsPortOpen(port))
                {
                    // A manager is starting or another program owns the port.
                    Thread.Sleep(4000);
                    ready = IsHealthy();
                }

                if (!ready)
                {
                    Fail(IsPortOpen(port)
                        ? "المنفذ " + port + " مشغول ببرنامج آخر.\n\n" +
                          "غيّر server.port في config.json أو أوقف البرنامج الآخر."
                        : "لم يبدأ المدير.\n\n" +
                          "شغّل الأمر npm start في طرفية داخل المجلد لترى رسالة الخطأ:\n" + appDir);
                    return 1;
                }
            }
        }

        ShowPanel(panelUrl);

        if (!useTray)
        {
            if (panelForm != null) Application.Run(panelForm);
            return 0;
        }

        RunTray();
        return 0;
    }

    static Mutex trayMutex;
    static EventWaitHandle showEvent;
    static Control uiMarshal;
    const string ShowEventName = "Local\\NodeHostPanelShow";

    // Extracts the embedded app bundle (EarthHost.app.zip) to
    // %LOCALAPPDATA%\EarthHost\app-<version> and starts the inner NodeHostPanel.exe.
    // Returns true when the app was extracted and the inner process was started.
    static bool TryBootstrapPortable(string[] args)
    {
        try
        {
            System.Reflection.Assembly asm = System.Reflection.Assembly.GetExecutingAssembly();
            string resName = null;
            foreach (string n in asm.GetManifestResourceNames())
            {
                if (n.EndsWith("EarthHost.app.zip", StringComparison.OrdinalIgnoreCase)) { resName = n; break; }
            }
            if (resName == null) return false;

            string target = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "EarthHost", "app-" + BundleVersion);
            string marker = Path.Combine(target, ".bundle-version");
            bool ready = File.Exists(Path.Combine(target, "server.js"))
                && File.Exists(Path.Combine(target, "NodeHostPanel.exe"))
                && File.Exists(marker)
                && File.ReadAllText(marker).Trim() == BundleVersion;

            if (!ready)
            {
                if (Directory.Exists(target))
                {
                    try { Directory.Delete(target, true); } catch { }
                }
                Directory.CreateDirectory(target);
                string tmpZip = Path.Combine(Path.GetTempPath(), "earthhost-app-" + Guid.NewGuid().ToString("N") + ".zip");
                try
                {
                    using (Stream s = asm.GetManifestResourceStream(resName))
                    using (FileStream fs = File.Create(tmpZip))
                    {
                        s.CopyTo(fs);
                    }
                    System.IO.Compression.ZipFile.ExtractToDirectory(tmpZip, target);
                }
                finally
                {
                    try { File.Delete(tmpZip); } catch { }
                }
                File.WriteAllText(marker, BundleVersion);
            }

            string innerExe = Path.Combine(target, "NodeHostPanel.exe");
            if (!File.Exists(innerExe)) return false;

            StringBuilder argLine = new StringBuilder();
            foreach (string a in args)
            {
                if (argLine.Length > 0) argLine.Append(' ');
                argLine.Append('"').Append(a.Replace("\"", "\\\"")).Append('"');
            }

            ProcessStartInfo psi = new ProcessStartInfo(innerExe, argLine.ToString());
            psi.WorkingDirectory = target;
            psi.UseShellExecute = false;
            Process.Start(psi);
            return true;
        }
        catch
        {
            return false;
        }
    }

    static bool AcquireSingleInstance()
    {
        bool created;
        trayMutex = new Mutex(true, "Local\\NodeHostPanelTray", out created);
        if (created)
        {
            bool eventCreated;
            showEvent = new EventWaitHandle(false, EventResetMode.AutoReset, ShowEventName, out eventCreated);
            return true;
        }
        trayMutex.Dispose();
        trayMutex = null;
        return false;
    }

    // A second launch wakes the first one instead of opening another window.
    static void SignalExistingInstance()
    {
        try
        {
            using (EventWaitHandle ev = EventWaitHandle.OpenExisting(ShowEventName))
            {
                ev.Set();
            }
        }
        catch
        {
            // The first copy is closing; nothing to wake.
        }
    }

    static void StartShowWatcher()
    {
        if (showEvent == null) return;
        Thread watcher = new Thread(delegate()
        {
            while (true)
            {
                try
                {
                    if (!showEvent.WaitOne()) continue;
                }
                catch
                {
                    break;
                }
                try
                {
                    if (uiMarshal != null && !uiMarshal.IsDisposed)
                    {
                        uiMarshal.BeginInvoke((Action)delegate { ShowPanel(panelUrl); });
                    }
                }
                catch
                {
                    // The app is shutting down.
                }
            }
        });
        watcher.IsBackground = true;
        watcher.Start();
    }

    static void RunTray()
    {
        Application.EnableVisualStyles();

        tray = new NotifyIcon();
        tray.Icon = MakeIcon();
        tray.Visible = true;

        ContextMenuStrip menu = BuildMenu();
        tray.ContextMenuStrip = menu;
        tray.DoubleClick += delegate { ShowPanel(panelUrl); };

        CpuPercent(); // First sample has no previous value to compare.
        UpdateTip();

        tick = new System.Windows.Forms.Timer();
        tick.Interval = 2000;
        tick.Tick += delegate { UpdateTip(); CheckHealthNow(); CheckEventsNow(); };
        tick.Start();

        uiMarshal = new Control();
        uiMarshal.CreateControl();
        StartShowWatcher();

        Application.Run();

        if (tick != null) tick.Dispose();
        if (tray != null)
        {
            tray.Visible = false;
            tray.Dispose();
        }
    }

    static void UpdateTip()
    {
        if (tray == null) return;
        try
        {
            string tip = BuildTip();
            // NotifyIcon.Text rejects text longer than 63 characters.
            tray.Text = tip.Length > 63 ? tip.Substring(0, 63) : tip;
        }
        catch
        {
            // A tooltip that fails must not stop the icon.
        }
    }

    static string BuildTip()
    {
        MEMORYSTATUSEX mem = new MEMORYSTATUSEX();
        mem.Initialize();
        GlobalMemoryStatusEx(mem);

        double usedGb = (mem.ullTotalPhys - mem.ullAvailPhys) / 1073741824.0;
        double totalGb = mem.ullTotalPhys / 1073741824.0;
        TimeSpan up = DateTime.Now - startedAt;

        string time = up.TotalHours >= 1
            ? (int)up.TotalHours + ":" + up.Minutes.ToString("00")
            : up.Minutes + ":" + up.Seconds.ToString("00");
        string unit = up.TotalHours >= 1 ? "س" : "د";

        return "المعالج " + CpuPercent().ToString("0") + "% · الذاكرة " + mem.dwMemoryLoad + "%" +
               "\n" + usedGb.ToString("0.0") + " من " + totalGb.ToString("0") + " GB · يعمل " + time + unit;
    }

    static double CpuPercent()
    {
        ulong idle, kernel, user;
        if (!GetSystemTimes(out idle, out kernel, out user)) return 0;

        if (!cpuPrimed)
        {
            prevIdle = idle;
            prevKernel = kernel;
            prevUser = user;
            cpuPrimed = true;
            return 0;
        }

        ulong idleDelta = idle - prevIdle;
        ulong kernelDelta = kernel - prevKernel;
        ulong userDelta = user - prevUser;
        prevIdle = idle;
        prevKernel = kernel;
        prevUser = user;

        ulong total = kernelDelta + userDelta;
        if (total == 0) return 0;
        double busy = (double)(total - idleDelta) * 100.0 / (double)total;
        if (busy < 0) busy = 0;
        if (busy > 100) busy = 100;
        return busy;
    }

    static ContextMenuStrip BuildMenu()
    {
        ContextMenuStrip menu = new ContextMenuStrip();
        menu.Renderer = new ModernMenuRenderer();
        menu.Font = new Font("Segoe UI", 9.75f, FontStyle.Regular, GraphicsUnit.Point);
        menu.BackColor = Palette.Surface;
        menu.ShowImageMargin = true;
        menu.ImageScalingSize = new Size(18, 18);
        menu.Padding = new Padding(5, 7, 5, 7);
        menu.DropShadowEnabled = true;

        ToolStripMenuItem header = new ToolStripMenuItem("EarthHost");
        header.Enabled = false;
        header.Font = new Font("Segoe UI", 9f, FontStyle.Bold, GraphicsUnit.Point);
        header.Padding = new Padding(4, 2, 4, 2);

        ToolStripMenuItem open = MenuItem("فتح اللوحة", Glyphs.Window(), delegate { ShowPanel(panelUrl); });
        ToolStripMenuItem refresh = MenuItem("تحديث القياسات", Glyphs.Refresh(), delegate { UpdateTip(); });
        ToolStripMenuItem close = MenuItem("إغلاق الأيقونة", Glyphs.Close(), delegate
        {
            tray.Visible = false;
            Application.Exit();
        });

        menu.Items.Add(header);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(open);
        menu.Items.Add(refresh);
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add(close);

        // Rounded corners that match the dark surface.
        menu.Opened += delegate
        {
            using (GraphicsPath path = Rounded(new Rectangle(0, 0, menu.Width, menu.Height), 12))
            {
                menu.Region = new Region(path);
            }
        };
        return menu;
    }

    static ToolStripMenuItem MenuItem(string text, Image icon, EventHandler action)
    {
        ToolStripMenuItem item = new ToolStripMenuItem(text, icon, action);
        item.Padding = new Padding(8, 6, 10, 6);
        item.AutoSize = true;
        return item;
    }

    internal static Icon MakeIcon()
    {
        // Earth logo: the icon is embedded in the exe (scripts/launcher/app.ico).
        try
        {
            using (Stream stream = typeof(Program).Assembly.GetManifestResourceStream("NodeHostPanel.app.ico"))
            {
                if (stream != null)
                {
                    using (MemoryStream copy = new MemoryStream())
                    {
                        stream.CopyTo(copy);
                        copy.Position = 0;
                        return new Icon(copy);
                    }
                }
            }
        }
        catch
        {
            // Fall through to the drawn icon.
        }

        Bitmap bmp = new Bitmap(32, 32);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.Clear(Color.Transparent);

            // Soft outer glow keeps the icon from melting into a dark taskbar.
            using (GraphicsPath glow = Rounded(new Rectangle(0, 0, 32, 32), 11))
            using (Brush halo = new SolidBrush(Color.FromArgb(60, 56, 189, 248)))
            {
                g.FillPath(halo, glow);
            }

            using (GraphicsPath path = Rounded(new Rectangle(1, 1, 30, 30), 10))
            using (Brush bg = new LinearGradientBrush(new Rectangle(0, 0, 32, 32),
                Color.FromArgb(14, 165, 233), Color.FromArgb(16, 185, 129), 45f))
            {
                g.FillPath(bg, path);
            }

            // Three rounded bars, like a small traffic meter.
            int[] heights = { 8, 13, 18 };
            int[] alphas = { 190, 225, 255 };
            for (int i = 0; i < 3; i++)
            {
                using (GraphicsPath bar = Rounded(new Rectangle(7 + i * 7, 25 - heights[i], 4, heights[i]), 2))
                using (Brush fill = new SolidBrush(Color.FromArgb(alphas[i], 255, 255, 255)))
                {
                    g.FillPath(fill, bar);
                }
            }
        }
        return Icon.FromHandle(bmp.GetHicon());
    }

    internal static GraphicsPath Rounded(Rectangle rect, int radius)
    {
        GraphicsPath path = new GraphicsPath();
        int d = radius * 2;
        path.AddArc(rect.X, rect.Y, d, d, 180, 90);
        path.AddArc(rect.Right - d, rect.Y, d, d, 270, 90);
        path.AddArc(rect.Right - d, rect.Bottom - d, d, d, 0, 90);
        path.AddArc(rect.X, rect.Bottom - d, d, d, 90, 90);
        path.CloseFigure();
        return path;
    }

    static void ShowPanel(string url)
    {
        if (!openBrowser) return;

        // A native desktop window first. It hides to the tray when closed.
        if (ShowAppWindow(url)) return;

        // Fallback: a browser window without tabs or an address bar.
        string browser = FindBrowser();
        if (browser != null && StartAppWindow(browser, url)) return;

        try
        {
            Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
        }
        catch (Exception error)
        {
            Fail("تعذر فتح النافذة.\n\nافتح الرابط يدوياً:\n" + url + "\n\n" + error.Message);
        }
    }

    // Opens the panel in a WinForms window with the Edge WebView2 engine.
    // No browser UI, no tabs, no translation or sync prompts.
    static bool ShowAppWindow(string url)
    {
        try
        {
            if (panelForm != null && !panelForm.IsDisposed)
            {
                CheckHealthNow();
                if (!panelForm.Visible)
                {
                    panelForm.Show();
                }
                if (panelForm.WindowState == FormWindowState.Minimized)
                {
                    panelForm.WindowState = FormWindowState.Normal;
                }
                // Bring the existing window in front of other apps.
                panelForm.TopMost = true;
                panelForm.TopMost = false;
                panelForm.Activate();
                try
                {
                    ShowWindow(panelForm.Handle, 9); // SW_RESTORE
                    SetForegroundWindow(panelForm.Handle);
                }
                catch
                {
                    // Older Windows builds still get Activate().
                }
                return true;
            }

            // Throws when the WebView2 runtime is missing.
            CoreWebView2Environment.GetAvailableBrowserVersionString();
        }
        catch
        {
            return false;
        }

        try
        {
            string dataDir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NodeHostPanel",
                "webview");
            Directory.CreateDirectory(dataDir);

            Application.EnableVisualStyles();

            WebView2 web = new WebView2();
            ((ISupportInitialize)web).BeginInit();
            web.Dock = DockStyle.Fill;
            web.DefaultBackgroundColor = Color.FromArgb(4, 21, 38);
            web.CreationProperties = new CoreWebView2CreationProperties();
            web.CreationProperties.UserDataFolder = dataDir;
            web.CoreWebView2InitializationCompleted += delegate(object sender, CoreWebView2InitializationCompletedEventArgs e)
            {
                if (!e.IsSuccess || web.CoreWebView2 == null) return;
                CoreWebView2 core = web.CoreWebView2;
                core.Settings.AreDefaultContextMenusEnabled = false;
                core.Settings.IsStatusBarEnabled = false;
                core.Settings.IsZoomControlEnabled = false;
                // No browser shortcuts: F12, Ctrl+Shift+I, Ctrl+P and the like stay off.
                core.Settings.AreDevToolsEnabled = false;
                core.Settings.AreBrowserAcceleratorKeysEnabled = false;
                core.NewWindowRequested += delegate(object s2, CoreWebView2NewWindowRequestedEventArgs e2)
                {
                    e2.Handled = true;
                    try
                    {
                        Process.Start(new ProcessStartInfo(e2.Uri) { UseShellExecute = true });
                    }
                    catch
                    {
                        // An outside link that fails must not close the panel.
                    }
                };
                // If the local manager went away, never show the browser error page.
                core.NavigationCompleted += delegate(object s4, CoreWebView2NavigationCompletedEventArgs e4)
                {
                    if (e4.IsSuccess) return;
                    if (e4.WebErrorStatus == CoreWebView2WebErrorStatus.OperationCanceled) return;
                    offlineMode = false;
                    ShowOffline();
                    lastStartUtc = DateTime.MinValue;
                    CheckHealthNow();
                };
                // "Run a folder on this PC": the page asks for a folder, this shows the Windows picker.
                core.WebMessageReceived += (s3, e3) =>
                {
                    string message = e3.WebMessageAsJson ?? "";
                    if (message.IndexOf("retry", StringComparison.Ordinal) >= 0)
                    {
                        lastStartUtc = DateTime.MinValue;
                        CheckHealthNow();
                        return;
                    }
                    if (message.IndexOf("pickFolder", StringComparison.Ordinal) < 0) return;
                    using (FolderBrowserDialog picker = new FolderBrowserDialog())
                    {
                        picker.Description = "اختر مجلد المشروع";
                        picker.ShowNewFolderButton = false;
                        if (picker.ShowDialog(panelForm) != DialogResult.OK) return;
                        string picked = (picker.SelectedPath ?? "").TrimEnd('\\');
                        if (picked.Length == 0) return;
                        string json = picked.Replace("\\", "\\\\").Replace("\"", "\\\"");
                        core.PostWebMessageAsJson("{\"type\":\"folderPicked\",\"path\":\"" + json + "\"}");
                    }
                };
                core.Navigate(url);
            };

            Form form = new Form();
            form.Text = Title;
            form.Icon = MakeIcon();
            form.StartPosition = FormStartPosition.CenterScreen;
            form.ClientSize = new Size(1320, 860);
            form.MinimumSize = new Size(900, 620);
            form.BackColor = Color.FromArgb(4, 21, 38);
            form.Controls.Add(web);

            bool allowClose = false;
            form.Load += async (sender, loadArgs) =>
            {
                try
                {
                    await web.EnsureCoreWebView2Async(null);
                }
                catch (Exception error)
                {
                    allowClose = true;
                    panelForm = null;
                    form.Close();
                    Fail("تعذر فتح نافذة التطبيق.\n\n" + error.Message);
                }
            };
            form.HandleCreated += delegate
            {
                try
                {
                    int dark = 1;
                    DwmSetWindowAttribute(form.Handle, 20, ref dark, sizeof(int));
                    int caption = 0x00261504; // deep ocean blue
                    DwmSetWindowAttribute(form.Handle, 35, ref caption, sizeof(int));
                }
                catch
                {
                    // Older Windows builds keep the light title bar.
                }
            };
            form.FormClosing += delegate(object sender, FormClosingEventArgs e)
            {
                // With a tray icon, closing the window only hides it.
                if (useTray && !allowClose && e.CloseReason == CloseReason.UserClosing)
                {
                    e.Cancel = true;
                    form.Hide();
                }
            };

            ((ISupportInitialize)web).EndInit();
            panelForm = form;
            panelWeb = web;
            panelForm.Show();
            return true;
        }
        catch
        {
            panelForm = null;
            panelWeb = null;
            return false;
        }
    }

    static string FindBrowser()
    {
        string[] candidates = new string[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "Google\\Chrome\\Application\\chrome.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Microsoft\\Edge\\Application\\msedge.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Google\\Chrome\\Application\\chrome.exe")
        };
        for (int i = 0; i < candidates.Length; i++)
        {
            try
            {
                if (File.Exists(candidates[i])) return candidates[i];
            }
            catch
            {
                // Ignore unreadable candidates.
            }
        }
        return null;
    }

    static bool StartAppWindow(string browser, string url)
    {
        try
        {
            // A private profile keeps the panel apart from normal browsing sessions.
            string profile = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                "NodeHostPanel",
                "window");
            Directory.CreateDirectory(profile);

            string arguments =
                "--app=" + url +
                " --window-size=1320,900" +
                " --no-first-run --no-default-browser-check" +
                " --disable-translate --disable-sync" +
                " --disable-features=Translate,msEdgeTranslate,msEdgeSync,msEdgeSigninFRE,msEdgeFRE" +
                " --user-data-dir=\"" + profile + "\"";

            ProcessStartInfo info = new ProcessStartInfo(browser, arguments);
            info.UseShellExecute = false;
            info.WorkingDirectory = Path.GetDirectoryName(browser);
            Process.Start(info);
            return true;
        }
        catch
        {
            return false;
        }
    }

    static string ResolveConfigPath()
    {
        string custom = Environment.GetEnvironmentVariable("PANEL_CONFIG");
        if (!string.IsNullOrEmpty(custom))
        {
            return Path.IsPathRooted(custom) ? custom : Path.Combine(appDir, custom);
        }
        return Path.Combine(appDir, "config.json");
    }

    static int ReadPort(string configPath)
    {
        try
        {
            if (File.Exists(configPath))
            {
                string text = File.ReadAllText(configPath);
                Match match = Regex.Match(text, "\"port\"\\s*:\\s*(\\d+)");
                int port;
                if (match.Success &&
                    int.TryParse(match.Groups[1].Value, out port) &&
                    port > 0 && port < 65536)
                {
                    return port;
                }
            }
        }
        catch
        {
            // Fall back to the default port.
        }
        return DefaultPort;
    }

    static string FindNode()
    {
        string path = Environment.GetEnvironmentVariable("PATH");
        if (!string.IsNullOrEmpty(path))
        {
            string[] dirs = path.Split(';');
            for (int i = 0; i < dirs.Length; i++)
            {
                string dir = dirs[i].Trim().Trim('"');
                if (dir.Length == 0) continue;
                try
                {
                    string candidate = Path.Combine(dir, "node.exe");
                    if (File.Exists(candidate)) return candidate;
                }
                catch
                {
                    // Skip invalid PATH entries.
                }
            }
        }

        string[] extras = new string[]
        {
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "nodejs\\node.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), "nodejs\\node.exe"),
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs\\nodejs\\node.exe")
        };
        for (int i = 0; i < extras.Length; i++)
        {
            try
            {
                if (File.Exists(extras[i])) return extras[i];
            }
            catch
            {
                // Ignore unreadable candidates.
            }
        }
        return null;
    }

    static bool StartServer(string nodePath, string serverPath)
    {
        try
        {
            ProcessStartInfo info = new ProcessStartInfo(nodePath, "\"" + serverPath + "\"");
            info.WorkingDirectory = appDir;
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            info.WindowStyle = ProcessWindowStyle.Hidden;
            Process.Start(info);
            return true;
        }
        catch (Exception error)
        {
            Fail("تعذر تشغيل Node.js.\n\n" + error.Message);
            return false;
        }
    }

    // Watches the local manager. If it stops, EarthHost restarts it and shows its own
    // waiting page. If it comes back, the panel opens again by itself.
    static void CheckHealthNow()
    {
        if (healthBusy) return;
        healthBusy = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                if (IsHealthy())
                {
                    offlineNotified = false;
                    if (offlineMode)
                    {
                        offlineMode = false;
                        if (uiMarshal != null && !uiMarshal.IsDisposed)
                        {
                            try { uiMarshal.BeginInvoke((Action)ReloadPanel); } catch { }
                        }
                    }
                    return;
                }

                if (!offlineNotified)
                {
                    offlineNotified = true;
                    Notify("EarthHost - توقف المدير المحلي",
                        "المدير المحلي توقف. EarthHost يعيد تشغيله الآن.", ToolTipIcon.Error);
                }

                if ((DateTime.UtcNow - lastStartUtc).TotalSeconds > 5)
                {
                    lastStartUtc = DateTime.UtcNow;
                    StartServerQuiet(FindNode(), managerServerPath);
                }
                ShowOffline();
            }
            catch
            {
                // A health check that fails must never stop the app.
            }
            finally
            {
                healthBusy = false;
            }
        });
    }

    // Reads new error events (project crash, resource limit) and shows a Windows
    // notification for each one. It runs even while the panel window is hidden.
    static void CheckEventsNow()
    {
        if (eventsBusy || string.IsNullOrEmpty(eventsUrl) || tray == null) return;
        eventsBusy = true;
        ThreadPool.QueueUserWorkItem(delegate
        {
            try
            {
                string url = eventsUrl + (lastEventId >= 0 ? "?since=" + lastEventId.ToString(CultureInfo.InvariantCulture) : "");
                HttpWebRequest request = (HttpWebRequest)WebRequest.Create(url);
                request.Method = "GET";
                request.Timeout = 2000;
                request.Proxy = null;
                request.KeepAlive = false;
                string body;
                using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
                using (StreamReader reader = new StreamReader(response.GetResponseStream(), Encoding.UTF8))
                {
                    body = reader.ReadToEnd();
                }

                Match lastMatch = Regex.Match(body, @"""lastId""\s*:\s*(\d+)");
                if (!lastMatch.Success) return;
                int lastId;
                if (!int.TryParse(lastMatch.Groups[1].Value, out lastId)) return;

                if (lastEventId < 0)
                {
                    // First check: remember where we are, do not replay old events.
                    lastEventId = lastId;
                    return;
                }
                if (lastId <= lastEventId)
                {
                    // Nothing new, or the manager restarted and its counter began again.
                    if (lastId < lastEventId) lastEventId = lastId;
                    return;
                }

                MatchCollection items = Regex.Matches(body,
                    @"\{""id"":(\d+),""kind"":""([^""]*)"",""projectId"":""(?:[^""\\]|\\.)*"",""title"":""((?:[^""\\]|\\.)*)"",""message"":""((?:[^""\\]|\\.)*)""\}");
                foreach (Match item in items)
                {
                    int id;
                    if (!int.TryParse(item.Groups[1].Value, out id) || id <= lastEventId) continue;
                    string kind = item.Groups[2].Value;
                    string title = UnescapeJson(item.Groups[3].Value);
                    string message = UnescapeJson(item.Groups[4].Value);
                    if (kind == "crash")
                    {
                        Notify("خطأ في " + title, message, ToolTipIcon.Error);
                    }
                    else if (kind == "limit" || kind == "restart")
                    {
                        Notify("تنبيه في " + title, message, ToolTipIcon.Warning);
                    }
                    lastEventId = id;
                }
                if (lastId > lastEventId) lastEventId = lastId;
            }
            catch
            {
                // A failed read must not stop the app; the next tick tries again.
            }
            finally
            {
                eventsBusy = false;
            }
        });
    }

    // Shows a Windows notification from the tray icon.
    static void Notify(string title, string message, ToolTipIcon icon)
    {
        if (tray == null) return;
        Action show = delegate
        {
            try
            {
                if (tray == null) return;
                string safeTitle = title.Length > 60 ? title.Substring(0, 60) : title;
                string safeMessage = message.Length > 240 ? message.Substring(0, 240) + "..." : message;
                ToastForm.ShowToast(safeTitle, safeMessage, icon, delegate { ShowPanel(panelUrl); });
            }
            catch
            {
                // A notification that fails must never stop the app.
            }
        };
        try
        {
            if (uiMarshal != null && !uiMarshal.IsDisposed && uiMarshal.InvokeRequired)
            {
                uiMarshal.BeginInvoke(show);
            }
            else
            {
                show();
            }
        }
        catch
        {
            // The app is shutting down.
        }
    }

    static string UnescapeJson(string value)
    {
        if (value.IndexOf('\\') < 0) return value;
        StringBuilder text = new StringBuilder(value.Length);
        for (int i = 0; i < value.Length; i++)
        {
            char c = value[i];
            if (c != '\\' || i + 1 >= value.Length)
            {
                text.Append(c);
                continue;
            }
            char next = value[++i];
            switch (next)
            {
                case 'n': text.Append('\n'); break;
                case 'r': text.Append('\r'); break;
                case 't': text.Append('\t'); break;
                case 'b': text.Append('\b'); break;
                case 'f': text.Append('\f'); break;
                case 'u':
                    int code;
                    if (i + 4 < value.Length &&
                        int.TryParse(value.Substring(i + 1, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out code))
                    {
                        text.Append((char)code);
                        i += 4;
                    }
                    else
                    {
                        text.Append("\\u");
                    }
                    break;
                default:
                    text.Append(next);
                    break;
            }
        }
        return text.ToString();
    }

    static void ShowOffline()
    {
        if (offlineMode) return;
        offlineMode = true;
        if (uiMarshal == null || uiMarshal.IsDisposed) return;
        try
        {
            uiMarshal.BeginInvoke((Action)delegate
            {
                try
                {
                    if (!offlineMode) return;
                    if (panelWeb != null && panelWeb.CoreWebView2 != null)
                    {
                        panelWeb.CoreWebView2.NavigateToString(OfflineHtml);
                    }
                }
                catch
                {
                    // The window is closing.
                }
            });
        }
        catch
        {
            // The app is shutting down.
        }
    }

    static void ReloadPanel()
    {
        try
        {
            if (panelWeb != null && panelWeb.CoreWebView2 != null)
            {
                panelWeb.CoreWebView2.Navigate(panelUrl);
            }
        }
        catch
        {
            // The window is closing.
        }
    }

    static void StartServerQuiet(string nodePath, string serverPath)
    {
        if (string.IsNullOrEmpty(nodePath) || string.IsNullOrEmpty(serverPath)) return;
        try
        {
            ProcessStartInfo info = new ProcessStartInfo(nodePath, "\"" + serverPath + "\"");
            info.WorkingDirectory = appDir;
            info.UseShellExecute = false;
            info.CreateNoWindow = true;
            info.WindowStyle = ProcessWindowStyle.Hidden;
            Process.Start(info);
        }
        catch
        {
            // The offline page keeps showing and the next tick tries again.
        }
    }

    static bool IsHealthy()
    {
        try
        {
            HttpWebRequest request = (HttpWebRequest)WebRequest.Create(healthUrl);
            request.Method = "GET";
            request.Timeout = 2000;
            request.Proxy = null;
            request.KeepAlive = false;
            using (HttpWebResponse response = (HttpWebResponse)request.GetResponse())
            {
                return (int)response.StatusCode == 200;
            }
        }
        catch
        {
            return false;
        }
    }

    static bool IsPortOpen(int port)
    {
        TcpClient client = new TcpClient();
        try
        {
            IAsyncResult result = client.BeginConnect("127.0.0.1", port, null, null);
            if (!result.AsyncWaitHandle.WaitOne(800)) return false;
            client.EndConnect(result);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            client.Close();
        }
    }

    static void Fail(string message)
    {
        MessageBox.Show(message, Title, MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }

    [StructLayout(LayoutKind.Sequential)]
    class MEMORYSTATUSEX
    {
        public uint dwLength;
        public uint dwMemoryLoad;
        public ulong ullTotalPhys;
        public ulong ullAvailPhys;
        public ulong ullTotalPageFile;
        public ulong ullAvailPageFile;
        public ulong ullTotalVirtual;
        public ulong ullAvailVirtual;
        public ulong ullAvailExtendedVirtual;

        public void Initialize()
        {
            dwLength = (uint)Marshal.SizeOf(typeof(MEMORYSTATUSEX));
        }
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GlobalMemoryStatusEx([In, Out] MEMORYSTATUSEX buffer);

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetSystemTimes(out ulong idleTime, out ulong kernelTime, out ulong userTime);

    [DllImport("dwmapi.dll")]
    static extern int DwmSetWindowAttribute(IntPtr hwnd, int attribute, ref int value, int size);
}

static class Palette
{
    public static readonly Color Surface = Color.FromArgb(8, 36, 60);
    public static readonly Color Hover = Color.FromArgb(18, 59, 94);
    public static readonly Color Border = Color.FromArgb(28, 77, 115);
    public static readonly Color Text = Color.FromArgb(242, 249, 255);
    public static readonly Color Muted = Color.FromArgb(139, 176, 203);
    public static readonly Color Accent = Color.FromArgb(47, 191, 113);
}

// EarthHost notification card: dark rounded toast in the bottom-right corner.
// It replaces the plain Windows balloon (which shows the exe file name).
class ToastForm : Form
{
    const int ToastWidth = 392;
    const int Pad = 18;
    const int Radius = 14;
    const int IconSize = 28;
    const int Gap = 10;
    const int StackMargin = 18;
    const int ShownMs = 6500;

    static readonly List<ToastForm> Active = new List<ToastForm>();
    static readonly Color BrandColor = Color.FromArgb(126, 174, 210);
    static readonly Color BodyColor = Color.FromArgb(186, 214, 235);

    readonly Font brandFont = new Font("Segoe UI", 8.75f, FontStyle.Bold);
    readonly Font titleFont = new Font("Segoe UI", 10.75f, FontStyle.Bold);
    readonly Font bodyFont = new Font("Segoe UI", 9.5f, FontStyle.Regular);
    readonly System.Windows.Forms.Timer animTimer = new System.Windows.Forms.Timer();
    readonly System.Windows.Forms.Timer lifeTimer = new System.Windows.Forms.Timer();
    readonly Action onClick;
    readonly Color accent;
    Icon icon;
    Rectangle iconRect;
    Rectangle brandRect;
    Rectangle titleRect;
    Rectangle bodyRect;
    string heading;
    string body;
    int targetTop;
    int animStart;
    bool animatingOut;
    bool closing;

    const TextFormatFlags RtlWrap =
        TextFormatFlags.Right | TextFormatFlags.RightToLeft | TextFormatFlags.WordBreak |
        TextFormatFlags.NoPrefix | TextFormatFlags.Top;
    const TextFormatFlags RtlLine =
        TextFormatFlags.Right | TextFormatFlags.RightToLeft | TextFormatFlags.NoPrefix |
        TextFormatFlags.SingleLine | TextFormatFlags.VerticalCenter |
        TextFormatFlags.EndEllipsis;

    public static void ShowToast(string title, string message, ToolTipIcon kind, Action clickAction)
    {
        ToastForm toast = new ToastForm(title, message, kind, clickAction);
        Rectangle area = Screen.PrimaryScreen.WorkingArea;

        // Keep at most three cards; the oldest one leaves first.
        if (Active.Count >= 3)
        {
            Active[0].CloseToast();
        }

        int top = area.Bottom - toast.Height - StackMargin;
        for (int i = Active.Count - 1; i >= 0; i--)
        {
            ToastForm older = Active[i];
            if (older.IsDisposed || older.closing)
            {
                Active.RemoveAt(i);
                continue;
            }
            int olderTop = top - Gap - older.Height;
            older.targetTop = olderTop;
            older.Top = olderTop;
            top = olderTop;
        }

        toast.targetTop = top;
        toast.Left = area.Right - toast.Width - StackMargin;
        toast.Top = top + 16;
        Active.Add(toast);
        toast.FormClosed += delegate { Active.Remove(toast); };
        toast.Show();
        toast.StartAnimation();
    }

    public ToastForm(string title, string message, ToolTipIcon kind, Action clickAction)
    {
        heading = title ?? "";
        body = message ?? "";
        onClick = clickAction;
        accent = kind == ToolTipIcon.Error
            ? Color.FromArgb(248, 113, 113)
            : kind == ToolTipIcon.Warning ? Color.FromArgb(251, 191, 36) : Color.FromArgb(47, 191, 113);

        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        TopMost = true;
        StartPosition = FormStartPosition.Manual;
        BackColor = Color.FromArgb(9, 34, 57);
        DoubleBuffered = true;
        Cursor = Cursors.Hand;
        RightToLeft = RightToLeft.Yes;
        Opacity = 0;

        try { icon = Program.MakeIcon(); } catch { icon = null; }

        int textWidth = ToastWidth - Pad * 2;
        Size titleSize = TextRenderer.MeasureText(heading, titleFont, new Size(textWidth, 2000), RtlWrap);
        Size bodySize = string.IsNullOrEmpty(body)
            ? Size.Empty
            : TextRenderer.MeasureText(body, bodyFont, new Size(textWidth, 2000), RtlWrap);

        iconRect = new Rectangle(ToastWidth - Pad - IconSize, Pad - 3, IconSize, IconSize);
        brandRect = new Rectangle(Pad, Pad - 3, textWidth - IconSize - 8, IconSize);
        int titleTop = Pad + IconSize + 12;
        titleRect = new Rectangle(Pad, titleTop, textWidth, titleSize.Height);
        bodyRect = bodySize.Height > 0
            ? new Rectangle(Pad, titleRect.Bottom + 3, textWidth, bodySize.Height)
            : Rectangle.Empty;

        Width = ToastWidth;
        Height = bodyRect.Height > 0 ? bodyRect.Bottom + Pad - 2 : titleRect.Bottom + Pad + 2;

        using (GraphicsPath shape = Program.Rounded(new Rectangle(0, 0, Width, Height), Radius))
        {
            Region = new Region(shape);
        }

        lifeTimer.Interval = ShownMs;
        lifeTimer.Tick += delegate { lifeTimer.Stop(); CloseToast(); };
        animTimer.Interval = 15;
        animTimer.Tick += AnimTick;
    }

    protected override bool ShowWithoutActivation
    {
        get { return true; }
    }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams cp = base.CreateParams;
            cp.ExStyle |= 0x00000080; // tool window: no taskbar button, no Alt+Tab entry
            cp.ExStyle |= 0x08000000; // never take focus from the active app
            cp.ClassStyle |= 0x00020000; // soft drop shadow
            return cp;
        }
    }

    void StartAnimation()
    {
        animatingOut = false;
        animStart = Environment.TickCount;
        Opacity = 0;
        animTimer.Start();
    }

    void CloseToast()
    {
        if (closing || IsDisposed) return;
        closing = true;
        lifeTimer.Stop();
        animatingOut = true;
        animStart = Environment.TickCount;
        animTimer.Start();
    }

    void AnimTick(object sender, EventArgs e)
    {
        int elapsed = unchecked(Environment.TickCount - animStart);
        if (!animatingOut)
        {
            float p = Math.Min(1f, elapsed / 180f);
            float eased = 1f - (1f - p) * (1f - p);
            Opacity = eased;
            Top = targetTop + (int)((1f - eased) * 16f);
            if (p >= 1f)
            {
                Opacity = 1;
                Top = targetTop;
                animTimer.Stop();
                lifeTimer.Start();
            }
            return;
        }

        float q = Math.Min(1f, elapsed / 200f);
        Opacity = 1f - q;
        if (q >= 1f)
        {
            animTimer.Stop();
            Close();
        }
    }

    protected override void OnMouseClick(MouseEventArgs e)
    {
        base.OnMouseClick(e);
        if (onClick != null)
        {
            try { onClick(); } catch { }
        }
        CloseToast();
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.ClearTypeGridFit;

        Rectangle card = new Rectangle(0, 0, Width, Height);
        using (GraphicsPath shape = Program.Rounded(new Rectangle(1, 1, Width - 3, Height - 3), Radius - 1))
        {
            using (LinearGradientBrush fill = new LinearGradientBrush(
                new Rectangle(0, 0, Width, Height),
                Color.FromArgb(13, 47, 77),
                Color.FromArgb(6, 27, 47),
                100f))
            {
                g.FillPath(fill, shape);
            }
            using (Pen edge = new Pen(Color.FromArgb(38, 94, 136), 1f))
            {
                g.DrawPath(edge, shape);
            }
        }

        // Soft inner light at the top edge.
        using (LinearGradientBrush sheen = new LinearGradientBrush(
            new Rectangle(0, 1, Width, 40),
            Color.FromArgb(26, 120, 190, 235),
            Color.FromArgb(0, 120, 190, 235),
            90f))
        using (GraphicsPath top = Program.Rounded(new Rectangle(1, 1, Width - 3, 40), Radius - 1))
        {
            g.FillPath(sheen, top);
        }

        // Accent bar on the right edge: red for errors, amber for warnings, green otherwise.
        using (GraphicsPath bar = Program.Rounded(new Rectangle(Width - 9, 13, 3, Height - 26), 1))
        using (SolidBrush barBrush = new SolidBrush(accent))
        {
            g.FillPath(barBrush, bar);
        }

        if (icon != null)
        {
            g.DrawIcon(icon, iconRect);
        }

        TextRenderer.DrawText(g, "EarthHost", brandFont, brandRect, BrandColor, RtlLine);
        TextRenderer.DrawText(g, heading, titleFont, titleRect, Color.FromArgb(243, 250, 255), RtlWrap);
        if (bodyRect.Height > 0)
        {
            TextRenderer.DrawText(g, body, bodyFont, bodyRect, BodyColor, RtlWrap);
        }
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            animTimer.Dispose();
            lifeTimer.Dispose();
            brandFont.Dispose();
            titleFont.Dispose();
            bodyFont.Dispose();
        }
        base.Dispose(disposing);
    }
}

// Dark rounded menu drawn by hand so it does not look like a plain Windows menu.
class ModernMenuRenderer : ToolStripProfessionalRenderer
{
    public ModernMenuRenderer() : base(new ModernColorTable())
    {
        RoundedEdges = true;
    }

    protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e)
    {
        using (SolidBrush brush = new SolidBrush(Palette.Surface))
        {
            e.Graphics.FillRectangle(brush, e.AffectedBounds);
        }
    }

    protected override void OnRenderImageMargin(ToolStripRenderEventArgs e)
    {
        using (SolidBrush brush = new SolidBrush(Palette.Surface))
        {
            e.Graphics.FillRectangle(brush, e.AffectedBounds);
        }
    }

    protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e)
    {
        // A rounded region draws the edge; a square border would break it.
    }

    protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
    {
        if (!e.Item.Selected || !e.Item.Enabled) return;

        Rectangle bounds = new Rectangle(4, 1, e.Item.Width - 8, e.Item.Height - 2);
        if (bounds.Width <= 0 || bounds.Height <= 0) return;

        e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
        using (GraphicsPath path = Program.Rounded(bounds, 8))
        using (Brush brush = new LinearGradientBrush(bounds, Palette.Hover,
            Color.FromArgb(17, 24, 39), 90f))
        {
            e.Graphics.FillPath(brush, path);
        }
        using (Pen accent = new Pen(Palette.Accent, 2f))
        {
            e.Graphics.DrawLine(accent, bounds.Right - 1, bounds.Top + 6, bounds.Right - 1, bounds.Bottom - 6);
        }
    }

    protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e)
    {
        e.TextColor = e.Item.Enabled ? Palette.Text : Palette.Muted;
        base.OnRenderItemText(e);
    }

    protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e)
    {
        Rectangle content = e.Item.ContentRectangle;
        using (Pen pen = new Pen(Palette.Border))
        {
            e.Graphics.DrawLine(pen, content.Left + 10, content.Height / 2, content.Right - 10, content.Height / 2);
        }
    }
}

class ModernColorTable : ProfessionalColorTable
{
    public override Color ToolStripDropDownBackground { get { return Palette.Surface; } }
    public override Color ImageMarginGradientBegin { get { return Palette.Surface; } }
    public override Color ImageMarginGradientMiddle { get { return Palette.Surface; } }
    public override Color ImageMarginGradientEnd { get { return Palette.Surface; } }
    public override Color MenuItemSelected { get { return Palette.Hover; } }
    public override Color MenuItemBorder { get { return Palette.Accent; } }
    public override Color MenuBorder { get { return Palette.Border; } }
    public override Color SeparatorDark { get { return Palette.Border; } }
    public override Color SeparatorLight { get { return Palette.Surface; } }
}

// Small line icons for the menu items.
static class Glyphs
{
    public static Image Window()
    {
        Bitmap bmp = new Bitmap(16, 16);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using (Pen pen = new Pen(Palette.Accent, 1.4f))
            {
                g.DrawRectangle(pen, 1.75f, 3f, 12.5f, 10f);
                g.DrawLine(pen, 2f, 6f, 14f, 6f);
            }
            using (Brush dot = new SolidBrush(Palette.Accent))
            {
                g.FillEllipse(dot, 3.6f, 4f, 1.8f, 1.8f);
            }
        }
        return bmp;
    }

    public static Image Refresh()
    {
        Bitmap bmp = new Bitmap(16, 16);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using (Pen pen = new Pen(Palette.Text, 1.5f))
            {
                g.DrawArc(pen, 2.5f, 2.5f, 11f, 11f, -50f, 290f);
            }
            using (Brush arrow = new SolidBrush(Palette.Text))
            {
                g.FillPolygon(arrow, new PointF[]
                {
                    new PointF(11.6f, 0.8f),
                    new PointF(14.6f, 3.4f),
                    new PointF(10.8f, 4.6f)
                });
            }
        }
        return bmp;
    }

    public static Image Close()
    {
        Bitmap bmp = new Bitmap(16, 16);
        using (Graphics g = Graphics.FromImage(bmp))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            using (Pen pen = new Pen(Color.FromArgb(248, 113, 113), 1.6f))
            {
                pen.StartCap = LineCap.Round;
                pen.EndCap = LineCap.Round;
                g.DrawLine(pen, 4f, 4f, 12f, 12f);
                g.DrawLine(pen, 12f, 4f, 4f, 12f);
            }
        }
        return bmp;
    }
}

