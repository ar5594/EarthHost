using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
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

        Assembly asm = Assembly.GetExecutingAssembly();
        string resName = null;
        foreach (string n in asm.GetManifestResourceNames())
        {
            if (n.EndsWith("EarthHost.app.zip", StringComparison.OrdinalIgnoreCase)) { resName = n; break; }
        }
        if (resName == null) throw new Exception("حزمة التطبيق المدمجة غير موجودة في المثبّت.");

        progress("جارٍ استخراج الملفات...", 0);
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
                    progress("جارٍ استخراج الملفات...", percent);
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

        progress("جارٍ إنشاء الاختصارات...", 86);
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

        progress("جارٍ تسجيل التطبيق...", 94);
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

        progress("تم التثبيت.", 100);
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
                    MessageBox.Show("تعذّر بدء إلغاء التثبيت: " + ex.Message, AppName, MessageBoxButtons.OK, MessageBoxIcon.Error);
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
            MessageBox.Show("تم إلغاء تثبيت " + AppName + ".", AppName, MessageBoxButtons.OK, MessageBoxIcon.Information);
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
// Wizard UI
// ---------------------------------------------------------------------
class SetupForm : Form
{
    const string LicenseText =
        "EarthHost - برنامج مجاني ومفتوح المصدر بترخيص MIT.\r\n\r\n" +
        "يُسمح لك باستخدام البرنامج ونسخه وتعديله وتوزيعه دون قيود، بشرط الاحتفاظ بإشعار حقوق النشر والترخيص.\r\n\r\n" +
        "البرنامج يُقدَّم كما هو، دون أي ضمان صريح أو ضمني. أنت مسؤول عن المشاريع التي تشغّلها وعن إعدادات الأمان على جهازك.\r\n\r\n" +
        "المتطلبات: Windows 10/11، Node.js 20 أو أحدث، وWebView2 Runtime.\r\n\r\n" +
        "بالضغط على \"أوافق\" أنت تقبل شروط الترخيص أعلاه.";

    readonly string defaultDir;
    readonly bool noLaunch;
    readonly string[] titles = {
        "اتفاقية الترخيص",
        "مجلد التثبيت",
        "جارٍ التثبيت",
        "اكتمل التثبيت"
    };

    Label titleLabel;
    Label subtitleLabel;
    Panel pageLicense;
    Panel pageFolder;
    Panel pageProgress;
    Panel pageFinish;
    CheckBox acceptBox;
    TextBox dirBox;
    CheckBox desktopBox;
    CheckBox startMenuBox;
    CheckBox startupBox;
    CheckBox launchBox;
    ProgressBar bar;
    Label statusLabel;
    Label finishLabel;
    Button nextBtn;
    Button backBtn;
    Button cancelBtn;

    int page = 0;
    int lastPercent = 0;
    bool installing;
    bool cancelled;

    public SetupForm(string targetDir, bool noLaunchFlag)
    {
        defaultDir = targetDir;
        noLaunch = noLaunchFlag;

        Text = "معالج تثبيت EarthHost";
        RightToLeft = RightToLeft.Yes;
        RightToLeftLayout = true;
        FormBorderStyle = FormBorderStyle.FixedSingle;
        MaximizeBox = false;
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(600, 400);
        Font = new Font("Segoe UI", 10f);
        BackColor = Color.White;

        Panel header = new Panel();
        header.Dock = DockStyle.Top;
        header.Height = 74;
        header.BackColor = Color.FromArgb(12, 46, 68);
        Controls.Add(header);

        titleLabel = new Label();
        titleLabel.AutoSize = false;
        titleLabel.Location = new Point(24, 14);
        titleLabel.Size = new Size(552, 26);
        titleLabel.Font = new Font("Segoe UI", 14f, FontStyle.Bold);
        titleLabel.ForeColor = Color.White;
        titleLabel.Text = "معالج تثبيت EarthHost";
        header.Controls.Add(titleLabel);

        subtitleLabel = new Label();
        subtitleLabel.AutoSize = false;
        subtitleLabel.Location = new Point(24, 42);
        subtitleLabel.Size = new Size(552, 22);
        subtitleLabel.ForeColor = Color.FromArgb(178, 214, 236);
        subtitleLabel.Text = titles[0];
        header.Controls.Add(subtitleLabel);

        Panel nav = new Panel();
        nav.Dock = DockStyle.Bottom;
        nav.Height = 56;
        nav.BackColor = Color.FromArgb(245, 247, 249);
        Controls.Add(nav);

        nextBtn = new Button();
        nextBtn.Size = new Size(120, 34);
        nextBtn.Location = new Point(24, 11);
        nextBtn.Text = "التالي";
        nextBtn.BackColor = Color.FromArgb(47, 191, 113);
        nextBtn.ForeColor = Color.FromArgb(4, 21, 38);
        nextBtn.FlatStyle = FlatStyle.Flat;
        nextBtn.FlatAppearance.BorderSize = 0;
        nextBtn.Click += delegate { OnNext(); };
        nav.Controls.Add(nextBtn);

        backBtn = new Button();
        backBtn.Size = new Size(100, 34);
        backBtn.Location = new Point(154, 11);
        backBtn.Text = "السابق";
        backBtn.Click += delegate { OnBack(); };
        nav.Controls.Add(backBtn);

        cancelBtn = new Button();
        cancelBtn.Size = new Size(100, 34);
        cancelBtn.Location = new Point(nav.Width - 124, 11);
        cancelBtn.Anchor = AnchorStyles.Top | AnchorStyles.Left;
        cancelBtn.Text = "إلغاء";
        cancelBtn.Click += delegate { OnCancel(); };
        nav.Controls.Add(cancelBtn);
        nav.Resize += delegate
        {
            cancelBtn.Location = new Point(nav.ClientSize.Width - cancelBtn.Width - 24, 11);
        };

        // --- Page 0: license ---
        pageLicense = NewPage();
        Label licIntro = new Label();
        licIntro.AutoSize = false;
        licIntro.Location = new Point(24, 14);
        licIntro.Size = new Size(552, 24);
        licIntro.Text = "اقرأ شروط الترخيص ثم اختر \"أوافق\" للمتابعة.";
        pageLicense.Controls.Add(licIntro);

        TextBox licBox = new TextBox();
        licBox.Multiline = true;
        licBox.ReadOnly = true;
        licBox.ScrollBars = ScrollBars.Vertical;
        licBox.Location = new Point(24, 44);
        licBox.Size = new Size(552, 226);
        licBox.BackColor = Color.FromArgb(248, 250, 252);
        licBox.RightToLeft = RightToLeft.Yes;
        licBox.Text = LicenseText;
        pageLicense.Controls.Add(licBox);

        acceptBox = new CheckBox();
        acceptBox.AutoSize = true;
        acceptBox.Location = new Point(24, 282);
        acceptBox.Text = "أوافق على شروط الترخيص";
        acceptBox.CheckedChanged += delegate
        {
            if (page == 0) nextBtn.Enabled = acceptBox.Checked;
        };
        pageLicense.Controls.Add(acceptBox);

        // --- Page 1: folder ---
        pageFolder = NewPage();
        Label dirLabel = new Label();
        dirLabel.AutoSize = true;
        dirLabel.Location = new Point(24, 24);
        dirLabel.Text = "اختر المجلد الذي سيُثبَّت فيه EarthHost:";
        pageFolder.Controls.Add(dirLabel);

        dirBox = new TextBox();
        dirBox.Location = new Point(24, 56);
        dirBox.Size = new Size(440, 28);
        dirBox.Text = defaultDir;
        dirBox.RightToLeft = RightToLeft.No;
        pageFolder.Controls.Add(dirBox);

        Button browse = new Button();
        browse.Location = new Point(474, 54);
        browse.Size = new Size(102, 32);
        browse.Text = "استعراض...";
        browse.Click += delegate
        {
            FolderBrowserDialog dlg = new FolderBrowserDialog();
            dlg.Description = "اختر مجلد التثبيت";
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
                // Put the app in its own subfolder unless the chosen folder already is it.
                if (!string.Equals(Path.GetFileName(chosen.TrimEnd('\\')), "EarthHost", StringComparison.OrdinalIgnoreCase))
                    chosen = Path.Combine(chosen, "EarthHost");
                dirBox.Text = chosen;
            }
        };
        pageFolder.Controls.Add(browse);

        Label hint = new Label();
        hint.AutoSize = false;
        hint.Location = new Point(24, 96);
        hint.Size = new Size(552, 40);
        hint.ForeColor = Color.FromArgb(90, 110, 128);
        hint.Text = "يُفضَّل ترك المجلد الافتراضي (داخل حسابك) لأنه لا يحتاج صلاحيات مدير.";
        pageFolder.Controls.Add(hint);

        desktopBox = NewCheckBox("إنشاء اختصار على سطح المكتب", 150, true);
        pageFolder.Controls.Add(desktopBox);
        startMenuBox = NewCheckBox("إنشاء اختصار في قائمة ابدأ", 184, true);
        pageFolder.Controls.Add(startMenuBox);
        startupBox = NewCheckBox("تشغيل EarthHost مع بدء تشغيل Windows", 218, false);
        pageFolder.Controls.Add(startupBox);
        launchBox = NewCheckBox("تشغيل EarthHost بعد التثبيت", 252, !noLaunch);
        pageFolder.Controls.Add(launchBox);

        // --- Page 2: progress ---
        pageProgress = NewPage();
        statusLabel = new Label();
        statusLabel.AutoSize = false;
        statusLabel.Location = new Point(24, 24);
        statusLabel.Size = new Size(552, 26);
        statusLabel.Text = "جارٍ التثبيت...";
        pageProgress.Controls.Add(statusLabel);

        bar = new ProgressBar();
        bar.Location = new Point(24, 60);
        bar.Size = new Size(552, 26);
        bar.Minimum = 0;
        bar.Maximum = 100;
        pageProgress.Controls.Add(bar);

        Label note = new Label();
        note.AutoSize = false;
        note.Location = new Point(24, 104);
        note.Size = new Size(552, 48);
        note.ForeColor = Color.FromArgb(90, 110, 128);
        note.Text = "يُرجى الانتظار حتى انتهاء نسخ الملفات وإنشاء الاختصارات.";
        pageProgress.Controls.Add(note);

        // --- Page 3: finish ---
        pageFinish = NewPage();
        finishLabel = new Label();
        finishLabel.AutoSize = false;
        finishLabel.Location = new Point(24, 30);
        finishLabel.Size = new Size(552, 80);
        finishLabel.Font = new Font("Segoe UI", 12f, FontStyle.Bold);
        finishLabel.Text = "تم تثبيت EarthHost بنجاح.";
        pageFinish.Controls.Add(finishLabel);

        Label finishNote = new Label();
        finishNote.AutoSize = false;
        finishNote.Location = new Point(24, 118);
        finishNote.Size = new Size(552, 60);
        finishNote.ForeColor = Color.FromArgb(90, 110, 128);
        finishNote.Text = "يمكنك تشغيل EarthHost من اختصار سطح المكتب أو قائمة ابدأ. لإزالته لاحقاً استخدم \"إلغاء التثبيت\" من قائمة ابدأ أو من إعدادات التطبيقات.";
        pageFinish.Controls.Add(finishNote);

        ShowPage(0);
    }

    CheckBox NewCheckBox(string text, int y, bool isChecked)
    {
        CheckBox cb = new CheckBox();
        cb.AutoSize = true;
        cb.Location = new Point(24, y);
        cb.Text = text;
        cb.Checked = isChecked;
        return cb;
    }

    Panel NewPage()
    {
        Panel p = new Panel();
        p.Dock = DockStyle.Fill;
        p.Visible = false;
        Controls.Add(p);
        return p;
    }

    void ShowPage(int index)
    {
        page = index;
        pageLicense.Visible = index == 0;
        pageFolder.Visible = index == 1;
        pageProgress.Visible = index == 2;
        pageFinish.Visible = index == 3;
        subtitleLabel.Text = titles[index];

        backBtn.Visible = index == 1;
        cancelBtn.Visible = index < 2;
        nextBtn.Visible = index != 2;
        if (index == 0)
        {
            nextBtn.Text = "التالي";
            nextBtn.Enabled = acceptBox.Checked;
        }
        else if (index == 1)
        {
            nextBtn.Text = "تثبيت";
            nextBtn.Enabled = true;
        }
        else if (index == 3)
        {
            nextBtn.Text = "إنهاء";
            nextBtn.Enabled = true;
        }
    }

    void OnNext()
    {
        if (installing) return;
        if (page == 0)
        {
            if (!acceptBox.Checked) return;
            ShowPage(1);
        }
        else if (page == 1)
        {
            string dir = dirBox.Text.Trim();
            if (dir.Length == 0)
            {
                MessageBox.Show(this, "اختر مجلد التثبيت أولاً.", "EarthHost", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            try
            {
                dir = Path.GetFullPath(dir);
                Directory.CreateDirectory(dir);
            }
            catch (Exception ex)
            {
                MessageBox.Show(this, "مسار غير صالح: " + ex.Message, "EarthHost", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }
            dirBox.Text = dir;
            StartInstall(dir);
        }
        else if (page == 3)
        {
            if (launchBox.Checked && !noLaunch)
            {
                InstallerProgramLaunch(dirBox.Text);
            }
            Close();
        }
    }

    void OnBack()
    {
        if (installing) return;
        if (page == 1) ShowPage(0);
    }

    void OnCancel()
    {
        if (installing)
        {
            cancelled = true;
            return;
        }
        Close();
    }

    void StartInstall(string dir)
    {
        installing = true;
        cancelled = false;
        bar.Value = 0;
        ShowPage(2);
        backBtn.Visible = false;
        cancelBtn.Visible = false;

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
                        statusLabel.Text = "تم التثبيت.";
                        bar.Value = 100;
                        finishLabel.Text = "تم تثبيت EarthHost بنجاح في:\r\n" + dir;
                        ShowPage(3);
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
                        MessageBox.Show(this, "فشل التثبيت: " + ex.Message, "EarthHost", MessageBoxButtons.OK, MessageBoxIcon.Error);
                        ShowPage(1);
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
