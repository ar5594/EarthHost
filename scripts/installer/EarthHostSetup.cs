using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Globalization;
using System.IO.Compression;
using System.Reflection;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

// EarthHost installer (Setup).
// A small wizard: license agreement -> install folder -> progress -> finish.
// It extracts the embedded app bundle (EarthHost.app.zip), creates Desktop and
// Start Menu shortcuts, optionally a Windows startup shortcut, and registers
// an entry in "Apps & features" (HKCU uninstall key).
//
// Silent flags: /S (no UI) /D=<folder> /NOLAUNCH
// Uninstall: /uninstall (or run uninstall.exe from the install folder)
static class InstallerProgram
{
    const string AppName = "EarthHost";
    const string Version = "1.0.0";
    const string ExeName = "NodeHostPanel.exe";
    const string UninstallExeName = "uninstall.exe";
    const string UninstallKeyPath = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\EarthHost";

    // Follow the Windows display language: Arabic if Windows UI is Arabic, else English.
    public static bool IsArabic = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "ar";

    static string T(string en, string ar)
    {
        return IsArabic ? ar : en;
    }

    static string DefaultDir()
    {
        return Path.Combine(
            Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Programs"),
            AppName);
    }

    static string ArgValue(string[] args, string key)
    {
        foreach (string a in args)
        {
            if (a.StartsWith(key, StringComparison.OrdinalIgnoreCase))
            {
                string v = a.Substring(key.Length);
                if (v.StartsWith("=")) v = v.Substring(1);
                return v.Trim('"');
            }
        }
        return null;
    }

    [STAThread]
    static int Main(string[] args)
    {
        bool silent = false;
        bool uninstall = false;
        bool noLaunch = false;
        string langArg = ArgValue(args, "--lang") ?? ArgValue(args, "/lang");
        if (!string.IsNullOrEmpty(langArg))
        {
            langArg = langArg.ToLowerInvariant();
            if (langArg.StartsWith("ar")) IsArabic = true;
            else if (langArg.StartsWith("en")) IsArabic = false;
        }
        foreach (string a in args)
        {
            string l = a.ToLowerInvariant();
            if (l == "/s" || l == "--silent") silent = true;
            else if (l == "/uninstall" || l == "--uninstall" || l == "/u") uninstall = true;
            else if (l == "/nolaunch" || l == "--nolaunch") noLaunch = true;
        }

        if (uninstall)
        {
            string dir = ArgValue(args, "/D") ?? ArgValue(args, "--dir");
            if (dir == null)
            {
                try
                {
                    using (RegistryKey k = Registry.CurrentUser.OpenSubKey(UninstallKeyPath))
                    {
                        if (k != null) dir = k.GetValue("InstallLocation") as string;
                    }
                }
                catch { }
            }
            if (string.IsNullOrEmpty(dir)) dir = DefaultDir();
            return RunUninstall(dir, silent);
        }

        string targetDir = ArgValue(args, "/D") ?? ArgValue(args, "--dir") ?? DefaultDir();

        if (silent)
        {
            try
            {
                Install(targetDir, true, true, false, false, delegate(string s, int p) { });
                if (!noLaunch) Launch(targetDir);
                return 0;
            }
            catch (Exception ex)
            {
                Console.Error.WriteLine(ex.Message);
                return 1;
            }
        }

        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.Run(new SetupForm(targetDir, noLaunch));
        return 0;
    }

    static void Launch(string targetDir)
    {
        try
        {
            string exe = Path.Combine(targetDir, ExeName);
            if (File.Exists(exe))
            {
                ProcessStartInfo psi = new ProcessStartInfo(exe);
                psi.WorkingDirectory = targetDir;
                psi.UseShellExecute = false;
                Process.Start(psi);
            }
        }
        catch { }
    }

    // ---------------------------------------------------------------------
    // Install
    // ---------------------------------------------------------------------
    public delegate void ProgressHandler(string message, int percent);

    public static void InstallPublic(string targetDir, bool desktopShortcut, bool startMenuShortcut, bool startupShortcut, ProgressHandler progress)
    {
        Install(targetDir, desktopShortcut, startMenuShortcut, startupShortcut, false, progress);
    }

    public static void LaunchPublic(string targetDir)
    {
        Launch(targetDir);
    }

    static void Install(string targetDir, bool desktopShortcut, bool startMenuShortcut, bool startupShortcut, bool ignore, ProgressHandler progress)
    {
        targetDir = Path.GetFullPath(targetDir).TrimEnd('\\');
        Directory.CreateDirectory(targetDir);

        // Close a running EarthHost from this folder so the files are not locked.
        StopRunningInstances(targetDir);

        Assembly asm = Assembly.GetExecutingAssembly();
        string resName = null;
        foreach (string n in asm.GetManifestResourceNames())
        {
            if (n.EndsWith("EarthHost.app.zip", StringComparison.OrdinalIgnoreCase)) { resName = n; break; }
        }
        if (resName == null) throw new Exception(T("The embedded application bundle is missing from the installer.", "حزمة التطبيق المدمجة غير موجودة في المثبّت."));

        progress(T("Extracting files...", "جارٍ استخراج الملفات..."), 0);
        using (Stream rs = asm.GetManifestResourceStream(resName))
        using (ZipArchive archive = new ZipArchive(rs, ZipArchiveMode.Read))
        {
            long total = 0;
            foreach (ZipArchiveEntry e in archive.Entries) total += e.Length;
            if (total <= 0) total = 1;

            long done = 0;
            int lastPercent = -1;
            int count = 0;
            foreach (ZipArchiveEntry e in archive.Entries)
            {
                string rel = e.FullName.Replace('/', Path.DirectorySeparatorChar).Replace('\\', Path.DirectorySeparatorChar);
                if (string.IsNullOrEmpty(rel) || rel.EndsWith(Path.DirectorySeparatorChar.ToString())) continue;
                string outPath = Path.GetFullPath(Path.Combine(targetDir, rel));
                if (!outPath.StartsWith(targetDir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
                    continue; // skip unsafe paths
                string outDir = Path.GetDirectoryName(outPath);
                if (!string.IsNullOrEmpty(outDir)) Directory.CreateDirectory(outDir);
                if (File.Exists(outPath))
                {
                    try { File.SetAttributes(outPath, FileAttributes.Normal); } catch { }
                }
                using (Stream input = e.Open())
                using (FileStream output = File.Create(outPath))
                {
                    input.CopyTo(output);
                }
                done += e.Length;
                count++;
                int percent = (int)(done * 80 / total);
                if (percent != lastPercent && (percent > lastPercent))
                {
                    lastPercent = percent;
                    progress(T("Extracting files...", "جارٍ استخراج الملفات..."), percent);
                }
            }
        }

        // Self copy for Add/Remove Programs.
        try
        {
            string self = Assembly.GetExecutingAssembly().Location;
            string uninstaller = Path.Combine(targetDir, UninstallExeName);
            if (!string.Equals(self, uninstaller, StringComparison.OrdinalIgnoreCase))
                File.Copy(self, uninstaller, true);
        }
        catch { }

        progress(T("Creating shortcuts...", "جارٍ إنشاء الاختصارات..."), 86);
        string appExe = Path.Combine(targetDir, ExeName);
        if (desktopShortcut)
        {
            try
            {
                string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
                CreateShortcut(Path.Combine(desktop, AppName + ".lnk"), appExe, "", targetDir, AppName, appExe, 0);
            }
            catch { }
        }
        if (startMenuShortcut)
        {
            try
            {
                string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
                string folder = Path.Combine(programs, AppName);
                Directory.CreateDirectory(folder);
                CreateShortcut(Path.Combine(folder, AppName + ".lnk"), appExe, "", targetDir, AppName, appExe, 0);
                CreateShortcut(Path.Combine(folder, "Uninstall EarthHost.lnk"), Path.Combine(targetDir, UninstallExeName), "/uninstall", targetDir, "Uninstall EarthHost", appExe, 0);
            }
            catch { }
        }
        if (startupShortcut)
        {
            try
            {
                string startup = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
                CreateShortcut(Path.Combine(startup, AppName + ".lnk"), appExe, "--no-browser", targetDir, AppName, appExe, 0);
            }
            catch { }
        }

        progress(T("Registering the application...", "جارٍ تسجيل التطبيق..."), 94);
        try
        {
            using (RegistryKey k = Registry.CurrentUser.CreateSubKey(UninstallKeyPath))
            {
                k.SetValue("DisplayName", AppName);
                k.SetValue("DisplayVersion", Version);
                k.SetValue("Publisher", "ar5594");
                k.SetValue("DisplayIcon", appExe + ",0");
                k.SetValue("InstallLocation", targetDir);
                k.SetValue("UninstallString", "\"" + Path.Combine(targetDir, UninstallExeName) + "\" /uninstall");
                k.SetValue("NoModify", 1, RegistryValueKind.DWord);
                k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            }
        }
        catch { }

        progress(T("Installation complete.", "تم التثبيت."), 100);
    }

    // Stops NodeHostPanel.exe processes that are running from the target folder.
    static void StopRunningInstances(string targetDir)
    {
        try
        {
            string prefix = targetDir.TrimEnd('\\') + "\\";
            foreach (Process p in Process.GetProcessesByName("NodeHostPanel"))
            {
                try
                {
                    string path = null;
                    try { path = p.MainModule.FileName; } catch { }
                    if (path == null || !path.StartsWith(prefix, StringComparison.OrdinalIgnoreCase)) continue;
                    try { p.CloseMainWindow(); } catch { }
                    if (!p.WaitForExit(3000))
                    {
                        try { p.Kill(); } catch { }
                        p.WaitForExit(2000);
                    }
                }
                catch { }
            }
            // Give Windows a moment to release the DLL handles.
            System.Threading.Thread.Sleep(400);
        }
        catch { }
    }

    // ---------------------------------------------------------------------
    // Uninstall
    // ---------------------------------------------------------------------
    static int RunUninstall(string targetDir, bool silent)
    {
        targetDir = Path.GetFullPath(targetDir).TrimEnd('\\');

        // If we are running from inside the install folder, copy ourselves to TEMP
        // and run the copy, so the folder can be deleted.
        string self = Assembly.GetExecutingAssembly().Location;
        if (self.StartsWith(targetDir + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase))
        {
            try
            {
                string tmp = Path.Combine(Path.GetTempPath(), "earthhost-uninstall-" + Guid.NewGuid().ToString("N") + ".exe");
                File.Copy(self, tmp, true);
                ProcessStartInfo psi = new ProcessStartInfo(tmp, "/uninstall /D=\"" + targetDir + "\"" + (silent ? " /S" : ""));
                psi.UseShellExecute = false;
                Process.Start(psi);
                return 0;
            }
            catch (Exception ex)
            {
                if (!silent)
                    MessageBox.Show(T("Could not start uninstall: ", "تعذّر بدء إلغاء التثبيت: ") + ex.Message, AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
        }

        try
        {
            string desktop = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory);
            TryDelete(Path.Combine(desktop, AppName + ".lnk"));
            string programs = Environment.GetFolderPath(Environment.SpecialFolder.Programs);
            TryDelete(Path.Combine(programs, AppName, AppName + ".lnk"));
            TryDelete(Path.Combine(programs, AppName, "Uninstall EarthHost.lnk"));
            TryDeleteDir(Path.Combine(programs, AppName));
            string startup = Environment.GetFolderPath(Environment.SpecialFolder.Startup);
            TryDelete(Path.Combine(startup, AppName + ".lnk"));
            try { Registry.CurrentUser.DeleteSubKeyTree(UninstallKeyPath); } catch { }
        }
        catch { }

        if (Directory.Exists(targetDir))
        {
            try { Directory.Delete(targetDir, true); } catch { }
        }
        if (Directory.Exists(targetDir))
        {
            // Some files may still be locked; remove the folder after this process exits.
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo("cmd.exe",
                    "/c ping -n 3 127.0.0.1 >nul & rmdir /s /q \"" + targetDir + "\"");
                psi.CreateNoWindow = true;
                psi.UseShellExecute = false;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                Process.Start(psi);
            }
            catch { }
        }

        // Delete this temporary uninstaller copy shortly after exit.
        try
        {
            ProcessStartInfo psi = new ProcessStartInfo("cmd.exe",
                "/c ping -n 3 127.0.0.1 >nul & del /f /q \"" + self + "\"");
            psi.CreateNoWindow = true;
            psi.UseShellExecute = false;
            psi.WindowStyle = ProcessWindowStyle.Hidden;
            Process.Start(psi);
        }
        catch { }

        if (!silent)
            MessageBox.Show(T("Uninstalled " + AppName + ".", "تم إلغاء تثبيت " + AppName + "."), AppName, MessageBoxButtons.OK, MessageBoxIcon.Information);
        return 0;
    }

    static void TryDelete(string path)
    {
        try { if (File.Exists(path)) File.Delete(path); } catch { }
    }

    static void TryDeleteDir(string path)
    {
        try { if (Directory.Exists(path)) Directory.Delete(path, true); } catch { }
    }

    // ---------------------------------------------------------------------
    // Shortcuts
    // ---------------------------------------------------------------------
    static void CreateShortcut(string lnkPath, string target, string args, string workdir, string description, string iconPath, int iconIndex)
    {
        Type shellType = Type.GetTypeFromProgID("WScript.Shell");
        if (shellType == null) return;
        object shell = Activator.CreateInstance(shellType);
        object shortcut = shellType.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, shell, new object[] { lnkPath });
        Type scType = shortcut.GetType();
        scType.InvokeMember("TargetPath", BindingFlags.SetProperty, null, shortcut, new object[] { target });
        scType.InvokeMember("Arguments", BindingFlags.SetProperty, null, shortcut, new object[] { args ?? "" });
        scType.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, shortcut, new object[] { workdir ?? "" });
        scType.InvokeMember("Description", BindingFlags.SetProperty, null, shortcut, new object[] { description ?? "" });
        scType.InvokeMember("IconLocation", BindingFlags.SetProperty, null, shortcut, new object[] { iconPath + "," + iconIndex });
        scType.InvokeMember("Save", BindingFlags.InvokeMethod, null, shortcut, null);
    }
}

// ---------------------------------------------------------------------
// Wizard UI (Inno Setup style, follows the Windows display language)
// ---------------------------------------------------------------------
class SetupForm : Form
{
    const string AppVersionText = "1.0.0";
    readonly string windowTitle;

    readonly bool arabic;
    readonly string licenseText;
    readonly string[] headlines;
    readonly string[] subtitles;

    readonly string defaultDir;
    readonly bool noLaunch;

    Label headlineLabel;
    Label subtitleLabel;
    Panel body;
    Panel nav;

    Panel pageLicense;
    Panel pageDest;
    Panel pageTasks;
    Panel pageReady;
    Panel pageInstall;
    Panel pageFinish;

    RadioButton acceptRadio;
    RadioButton declineRadio;
    TextBox dirBox;
    CheckBox desktopBox;
    CheckBox startMenuBox;
    CheckBox startupBox;
    TextBox summaryBox;
    ProgressBar bar;
    Label statusLabel;
    CheckBox launchBox;

    Button nextBtn;
    Button backBtn;
    Button cancelBtn;

    int page = 0;
    int lastPercent = -1;
    bool installing;

    string T(string en, string ar)
    {
        return arabic ? ar : en;
    }

    public SetupForm(string targetDir, bool noLaunchFlag)
    {
        defaultDir = targetDir;
        noLaunch = noLaunchFlag;
        arabic = InstallerProgram.IsArabic;

        windowTitle = T("Setup - EarthHost " + AppVersionText, "إعداد - EarthHost " + AppVersionText);

        licenseText =
            "EarthHost " + AppVersionText + "\r\n\r\n" +
            T("No telemetry: this app collects no analytics and sends no usage data.",
              "بلا تتبّع: لا يجمع هذا التطبيق أي تحليلات ولا يرسل أي بيانات استخدام.") + "\r\n\r\n" +
            "MIT License\r\n\r\n" +
            T("Copyright (c) 2026 EarthHost contributors", "حقوق النشر (c) 2026 مساهمو EarthHost") + "\r\n\r\n" +
            "Permission is hereby granted, free of charge, to any person obtaining a copy\r\n" +
            "of this software and associated documentation files (the \"Software\"), to deal\r\n" +
            "in the Software without restriction, including without limitation the rights\r\n" +
            "to use, copy, modify, merge, publish, distribute, sublicense, and/or sell\r\n" +
            "copies of the Software, and to permit persons to whom the Software is\r\n" +
            "furnished to do so, subject to the following conditions:\r\n\r\n" +
            "The above copyright notice and this permission notice shall be included in all\r\n" +
            "copies or substantial portions of the Software.\r\n\r\n" +
            "THE SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR\r\n" +
            "IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,\r\n" +
            "FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE\r\n" +
            "AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER\r\n" +
            "LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,\r\n" +
            "OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE\r\n" +
            "SOFTWARE.";

        headlines = new string[]
        {
            T("License Agreement", "اتفاقية الترخيص"),
            T("Select Destination Location", "اختر مجلد التثبيت"),
            T("Select Additional Tasks", "اختر المهام الإضافية"),
            T("Ready to Install", "جاهز للتثبيت"),
            T("Installing", "جارٍ التثبيت"),
            T("Completing the EarthHost Setup Wizard", "اكتمل معالج إعداد EarthHost")
        };
        subtitles = new string[]
        {
            T("Please read the following important information before continuing.", "اقرأ المعلومات المهمة التالية قبل المتابعة."),
            T("Where should EarthHost be installed?", "أين تريد تثبيت EarthHost؟"),
            T("Which additional tasks should be performed?", "ما المهام الإضافية التي تريد تنفيذها؟"),
            T("Setup is now ready to begin installing EarthHost on your computer.", "الإعداد جاهز الآن لبدء تثبيت EarthHost على جهازك."),
            T("Please wait while Setup installs EarthHost on your computer.", "يُرجى الانتظار أثناء تثبيت EarthHost على جهازك."),
            T("Setup has finished installing EarthHost on your computer.", "انتهى الإعداد من تثبيت EarthHost على جهازك.")
        };

        Text = windowTitle;
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(500, 360);
        Font = new Font("Segoe UI", 9f);
        BackColor = Color.White;
        if (arabic)
        {
            RightToLeft = RightToLeft.Yes;
        }

        // Header
        Panel header = new Panel();
        header.Location = new Point(0, 0);
        header.Size = new Size(500, 64);
        header.BackColor = Color.White;
        Controls.Add(header);

        headlineLabel = new Label();
        headlineLabel.AutoSize = false;
        headlineLabel.Location = new Point(16, 12);
        headlineLabel.Size = new Size(410, 24);
        headlineLabel.Font = new Font("Segoe UI", 12f, FontStyle.Bold);
        headlineLabel.Text = headlines[0];
        header.Controls.Add(headlineLabel);

        subtitleLabel = new Label();
        subtitleLabel.AutoSize = false;
        subtitleLabel.Location = new Point(16, 36);
        subtitleLabel.Size = new Size(410, 20);
        subtitleLabel.ForeColor = Color.FromArgb(90, 90, 90);
        subtitleLabel.Text = subtitles[0];
        header.Controls.Add(subtitleLabel);

        PictureBox iconBox = new PictureBox();
        iconBox.Location = new Point(432, 6);
        iconBox.Size = new Size(52, 52);
        iconBox.SizeMode = PictureBoxSizeMode.CenterImage;
        try
        {
            Icon exeIcon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            if (exeIcon != null) iconBox.Image = exeIcon.ToBitmap();
        }
        catch { }
        header.Controls.Add(iconBox);

        // Bottom button bar
        nav = new Panel();
        nav.Location = new Point(0, 314);
        nav.Size = new Size(500, 46);
        nav.BackColor = Color.FromArgb(240, 240, 240);
        nav.BorderStyle = BorderStyle.FixedSingle;
        Controls.Add(nav);

        cancelBtn = new Button();
        cancelBtn.Size = new Size(78, 26);
        cancelBtn.Text = T("Cancel", "إلغاء");
        cancelBtn.Click += delegate { Close(); };
        nav.Controls.Add(cancelBtn);

        nextBtn = new Button();
        nextBtn.Size = new Size(78, 26);
        nextBtn.Text = T("Next >", "التالي >");
        nextBtn.Click += delegate { OnNext(); };
        nav.Controls.Add(nextBtn);

        backBtn = new Button();
        backBtn.Size = new Size(78, 26);
        backBtn.Text = T("< Back", "< السابق");
        backBtn.Click += delegate { OnBack(); };
        nav.Controls.Add(backBtn);

        nav.Resize += delegate { LayoutButtons(); };
        LayoutButtons();

        // Body container
        body = new Panel();
        body.Location = new Point(0, 64);
        body.Size = new Size(500, 250);
        body.BackColor = Color.White;
        Controls.Add(body);

        BuildLicensePage();
        BuildDestinationPage();
        BuildTasksPage();
        BuildReadyPage();
        BuildInstallPage();
        BuildFinishPage();

        ShowPage(0);
    }

    void LayoutButtons()
    {
        int right = nav.ClientSize.Width - 10;
        // From right to left: Cancel, Next, Back (mirrors the Inno Setup layout).
        cancelBtn.Location = new Point(right - cancelBtn.Width, 10);
        nextBtn.Location = new Point(cancelBtn.Left - 8 - nextBtn.Width, 10);
        backBtn.Location = new Point(nextBtn.Left - 8 - backBtn.Width, 10);
    }

    Panel NewPage()
    {
        Panel p = new Panel();
        p.Location = new Point(0, 0);
        p.Size = new Size(500, 250);
        p.BackColor = Color.White;
        p.Visible = false;
        body.Controls.Add(p);
        return p;
    }

    Label MakeLabel(string text, int x, int y, int w, int h)
    {
        Label l = new Label();
        l.AutoSize = false;
        l.Location = new Point(x, y);
        l.Size = new Size(w, h);
        l.Text = text;
        return l;
    }

    void BuildLicensePage()
    {
        pageLicense = NewPage();
        pageLicense.Controls.Add(MakeLabel(
            T("Please read the following License Agreement. You must accept the terms of this agreement before continuing with the installation.",
              "اقرأ اتفاقية الترخيص التالية. يجب أن توافق على شروطها قبل متابعة التثبيت."),
            16, 10, 468, 34));

        TextBox licBox = new TextBox();
        licBox.Multiline = true;
        licBox.ReadOnly = true;
        licBox.ScrollBars = ScrollBars.Vertical;
        licBox.Location = new Point(16, 48);
        licBox.Size = new Size(468, 142);
        licBox.BackColor = Color.White;
        licBox.Text = licenseText;
        pageLicense.Controls.Add(licBox);

        acceptRadio = new RadioButton();
        acceptRadio.AutoSize = true;
        acceptRadio.Location = new Point(16, 200);
        acceptRadio.Text = T("I accept the agreement", "أوافق على الاتفاقية");
        acceptRadio.CheckedChanged += delegate
        {
            if (page == 0) nextBtn.Enabled = acceptRadio.Checked;
        };
        pageLicense.Controls.Add(acceptRadio);

        declineRadio = new RadioButton();
        declineRadio.AutoSize = true;
        declineRadio.Location = new Point(16, 222);
        declineRadio.Text = T("I do not accept the agreement", "لا أوافق على الاتفاقية");
        declineRadio.Checked = true;
        pageLicense.Controls.Add(declineRadio);
    }

    void BuildDestinationPage()
    {
        pageDest = NewPage();
        pageDest.Controls.Add(MakeLabel(
            T("Setup will install EarthHost into the following folder.", "سيتم تثبيت EarthHost في المجلد التالي."),
            16, 10, 468, 20));
        pageDest.Controls.Add(MakeLabel(
            T("To continue, click Next. If you would like to select a different folder, click Browse.",
              "للمتابعة اضغط التالي. لاختيار مجلد آخر اضغط استعراض."),
            16, 32, 468, 32));

        dirBox = new TextBox();
        dirBox.Location = new Point(16, 76);
        dirBox.Size = new Size(372, 24);
        dirBox.Text = defaultDir;
        pageDest.Controls.Add(dirBox);

        Button browse = new Button();
        browse.Location = new Point(396, 75);
        browse.Size = new Size(88, 26);
        browse.Text = T("Browse...", "استعراض...");
        browse.Click += delegate
        {
            FolderBrowserDialog dlg = new FolderBrowserDialog();
            dlg.Description = T("Select the folder where EarthHost will be installed", "اختر المجلد الذي سيُثبَّت فيه EarthHost");
            dlg.ShowNewFolderButton = true;
            try
            {
                if (Directory.Exists(dirBox.Text)) dlg.SelectedPath = dirBox.Text;
                else dlg.SelectedPath = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            }
            catch { }
            if (dlg.ShowDialog(this) == DialogResult.OK)
            {
                string chosen = dlg.SelectedPath;
                if (!string.Equals(Path.GetFileName(chosen.TrimEnd('\\')), "EarthHost", StringComparison.OrdinalIgnoreCase))
                    chosen = Path.Combine(chosen, "EarthHost");
                dirBox.Text = chosen;
            }
        };
        pageDest.Controls.Add(browse);

        pageDest.Controls.Add(MakeLabel(
            T("At least 30 MB of free disk space is required.\r\nNo administrator rights are needed for the default folder.",
              "يلزم 30 ميغابايت على الأقل من المساحة الفارغة.\r\nالمجلد الافتراضي لا يحتاج صلاحيات مدير."),
            16, 116, 468, 40));
    }

    void BuildTasksPage()
    {
        pageTasks = NewPage();
        pageTasks.Controls.Add(MakeLabel(
            T("Select the additional tasks you would like Setup to perform while installing EarthHost, then click Next.",
              "اختر المهام الإضافية التي تريد أن ينفذها الإعداد أثناء تثبيت EarthHost، ثم اضغط التالي."),
            16, 10, 468, 34));

        desktopBox = new CheckBox();
        desktopBox.AutoSize = true;
        desktopBox.Location = new Point(16, 60);
        desktopBox.Text = T("Create a desktop shortcut", "إنشاء اختصار على سطح المكتب");
        desktopBox.Checked = true;
        pageTasks.Controls.Add(desktopBox);

        startMenuBox = new CheckBox();
        startMenuBox.AutoSize = true;
        startMenuBox.Location = new Point(16, 88);
        startMenuBox.Text = T("Create a Start Menu folder", "إنشاء مجلد في قائمة ابدأ");
        startMenuBox.Checked = true;
        pageTasks.Controls.Add(startMenuBox);

        startupBox = new CheckBox();
        startupBox.AutoSize = true;
        startupBox.Location = new Point(16, 116);
        startupBox.Text = T("Start EarthHost when Windows starts", "تشغيل EarthHost مع بدء تشغيل Windows");
        startupBox.Checked = false;
        pageTasks.Controls.Add(startupBox);
    }

    void BuildReadyPage()
    {
        pageReady = NewPage();
        pageReady.Controls.Add(MakeLabel(
            T("Click Install to continue with the installation, or click Back if you want to review or change any settings.",
              "اضغط تثبيت للمتابعة، أو اضغط السابق لمراجعة الإعدادات أو تغييرها."),
            16, 10, 468, 34));

        summaryBox = new TextBox();
        summaryBox.Multiline = true;
        summaryBox.ReadOnly = true;
        summaryBox.ScrollBars = ScrollBars.Vertical;
        summaryBox.Location = new Point(16, 52);
        summaryBox.Size = new Size(468, 150);
        summaryBox.BackColor = Color.White;
        pageReady.Controls.Add(summaryBox);
    }

    void BuildInstallPage()
    {
        pageInstall = NewPage();
        pageInstall.Controls.Add(MakeLabel(T("Installing", "جارٍ التثبيت"), 16, 10, 468, 20));

        statusLabel = MakeLabel(T("Please wait...", "يُرجى الانتظار..."), 16, 40, 468, 22);
        pageInstall.Controls.Add(statusLabel);

        bar = new ProgressBar();
        bar.Location = new Point(16, 72);
        bar.Size = new Size(468, 24);
        bar.Minimum = 0;
        bar.Maximum = 100;
        pageInstall.Controls.Add(bar);
    }

    void BuildFinishPage()
    {
        pageFinish = NewPage();
        pageFinish.Controls.Add(MakeLabel(
            T("EarthHost has been installed on your computer.\r\n\r\nClick Finish to exit Setup.",
              "تم تثبيت EarthHost على جهازك.\r\n\r\nاضغط إنهاء لإغلاق الإعداد."),
            16, 10, 468, 60));

        launchBox = new CheckBox();
        launchBox.AutoSize = true;
        launchBox.Location = new Point(16, 90);
        launchBox.Text = T("Launch EarthHost", "تشغيل EarthHost");
        launchBox.Checked = !noLaunch;
        pageFinish.Controls.Add(launchBox);
    }

    void ShowPage(int index)
    {
        page = index;
        pageLicense.Visible = index == 0;
        pageDest.Visible = index == 1;
        pageTasks.Visible = index == 2;
        pageReady.Visible = index == 3;
        pageInstall.Visible = index == 4;
        pageFinish.Visible = index == 5;
        headlineLabel.Text = headlines[index];
        subtitleLabel.Text = subtitles[index];

        backBtn.Visible = index == 1 || index == 2 || index == 3;
        backBtn.Enabled = index != 4;
        cancelBtn.Visible = index != 4 && index != 5;
        nextBtn.Visible = index != 4;
        if (index == 0)
        {
            nextBtn.Text = T("Next >", "التالي >");
            nextBtn.Enabled = acceptRadio.Checked;
        }
        else if (index == 1 || index == 2)
        {
            nextBtn.Text = T("Next >", "التالي >");
            nextBtn.Enabled = true;
        }
        else if (index == 3)
        {
            nextBtn.Text = T("Install", "تثبيت");
            nextBtn.Enabled = true;
            RefreshSummary();
        }
        else if (index == 5)
        {
            nextBtn.Text = T("Finish", "إنهاء");
            nextBtn.Enabled = true;
        }
        LayoutButtons();
    }

    void RefreshSummary()
    {
        StringBuilder sb = new StringBuilder();
        sb.AppendLine(T("Destination location:", "مجلد التثبيت:"));
        sb.AppendLine("   " + dirBox.Text);
        sb.AppendLine();
        sb.AppendLine(T("Additional tasks:", "المهام الإضافية:"));
        if (desktopBox.Checked) sb.AppendLine("   " + T("Create a desktop shortcut", "إنشاء اختصار على سطح المكتب"));
        if (startMenuBox.Checked) sb.AppendLine("   " + T("Create a Start Menu folder", "إنشاء مجلد في قائمة ابدأ"));
        if (startupBox.Checked) sb.AppendLine("   " + T("Start EarthHost when Windows starts", "تشغيل EarthHost مع بدء تشغيل Windows"));
        summaryBox.Text = sb.ToString();
    }

    void OnNext()
    {
        if (installing) return;
        if (page == 0)
        {
            if (!acceptRadio.Checked) return;
            ShowPage(1);
        }
        else if (page == 1)
        {
            string dir = dirBox.Text.Trim();
            if (dir.Length == 0)
            {
                MessageBox.Show(this, T("Select the installation folder first.", "اختر مجلد التثبيت أولاً."), windowTitle, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            try
            {
                dir = Path.GetFullPath(dir);
                Directory.CreateDirectory(dir);
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, T("Invalid path: ", "مسار غير صالح: ") + ex.Message, windowTitle, MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            dirBox.Text = dir;
            ShowPage(2);
        }
        else if (page == 2)
        {
            ShowPage(3);
        }
        else if (page == 3)
        {
            StartInstall(dirBox.Text);
        }
        else if (page == 5)
        {
            if (launchBox.Checked && !noLaunch)
                InstallerProgramLaunch(dirBox.Text);
            Close();
        }
    }

    void OnBack()
    {
        if (installing) return;
        if (page > 0 && page < 4) ShowPage(page - 1);
    }

    void StartInstall(string dir)
    {
        installing = true;
        bar.Value = 0;
        lastPercent = -1;
        ShowPage(4);

        bool desktop = desktopBox.Checked;
        bool startMenu = startMenuBox.Checked;
        bool startup = startupBox.Checked;

        Thread t = new Thread(delegate()
        {
            try
            {
                InstallerProgramInstall(dir, desktop, startMenu, startup, delegate(string msg, int pct)
                {
                    if (pct > lastPercent)
                    {
                        lastPercent = pct;
                        try
                        {
                            BeginInvoke((Action)delegate
                            {
                                statusLabel.Text = msg;
                                bar.Value = Math.Min(100, Math.Max(0, pct));
                            });
                        }
                        catch { }
                    }
                });

                try
                {
                    BeginInvoke((Action)delegate
                    {
                        installing = false;
                        statusLabel.Text = T("Done.", "تم.");
                        bar.Value = 100;
                        ShowPage(5);
                    });
                }
                catch { }
            }
            catch (Exception ex)
            {
                try
                {
                    BeginInvoke((Action)delegate
                    {
                        installing = false;
                        MessageBox.Show(this, T("Installation failed: ", "فشل التثبيت: ") + ex.Message, windowTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
                        ShowPage(3);
                    });
                }
                catch { }
            }
        });
        t.IsBackground = true;
        t.Start();
    }

    // Bridge to the private installer methods in InstallerProgram.
    static void InstallerProgramInstall(string dir, bool desktop, bool startMenu, bool startup, InstallerProgram.ProgressHandler cb)
    {
        InstallerProgram.InstallPublic(dir, desktop, startMenu, startup, cb);
    }

    static void InstallerProgramLaunch(string dir)
    {
        InstallerProgram.LaunchPublic(dir);
    }
}
