<div align="center">

<img src="public/assets/host-panel-logo.png" alt="EarthHost logo" width="128" />

# EarthHost

**A local, offline control panel for Node.js and Python 3 background projects on Windows.**

Start, monitor and manage Node.js and Python 3 processes from a modern WebView2 desktop window or your browser — no cloud, no accounts, no telemetry.

<p dir="rtl">لوحة تحكم محلية لإدارة مشاريع Node.js و Python 3 في الخلفية على Windows، بواجهة عربية وإنجليزية.</p>

[![Version](https://img.shields.io/badge/version-1.0.0-2fbf71?style=flat-square)](package.json)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D20-3c873a?style=flat-square&logo=node.js&logoColor=white)](package.json)
[![Platform](https://img.shields.io/badge/platform-Windows%2010%20%2F%2011-0078d4?style=flat-square&logo=windows&logoColor=white)](#system-requirements)
[![License](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-node%3Atest-8a63d2?style=flat-square)](#testing)

[Overview](#project-overview) · [Features](#key-features) · [Screenshots](#screenshots) · [Installation](#installation) · [Quick Start](#quick-start) · [Configuration](#configuration-reference) · [API](#api-overview) · [Security](#security-features)

</div>

---

## Table of Contents

- [📌 Project Overview](#project-overview)
- [✨ Highlights](#highlights)
- [🚀 Key Features](#key-features)
- [🖼️ Screenshots](#screenshots)
- [💻 System Requirements](#system-requirements)
- [📦 Installation](#installation)
- [⚡ Quick Start](#quick-start)
- [⚙️ Configuration Reference](#configuration-reference)
- [🧠 Memory and Resource Management](#memory-and-resource-management)
- [🛑 Concurrent Projects Limit](#concurrent-projects-limit)
- [🔒 Security Features](#security-features)
- [🏗️ Architecture](#architecture)
- [🧰 Technology Stack](#technology-stack)
- [📁 Project Structure](#project-structure)
- [🔌 API Overview](#api-overview)
- [🧪 Testing](#testing)
- [🛠️ Troubleshooting and FAQ](#troubleshooting-and-faq)
- [🤝 Contributing](#contributing)
- [📄 License](#license)

---

## Project Overview

EarthHost is a self-hosted panel that runs on your own machine and manages Node.js
programs in the background. A single Node.js process (`server.js`) serves the web UI on
`127.0.0.1:3789` by default, manages every project process, collects CPU/RAM metrics,
streams logs over WebSocket and writes rotated log files to disk.

On Windows you can also launch it through `NodeHostPanel.exe`, a small C# WinForms
launcher that opens the panel inside a dedicated WebView2 window, keeps a tray icon with
live stats and shows native Windows notifications when a project fails. The launcher
starts `node server.js` for you and keeps the manager alive.

Everything ships inside the repository: fonts, icons, Lottie stickers and UI code are
local files. There are no CDN requests, no external services and no auto-updates.
The only optional outbound feature is opt-in request tracing (see
[Security Features](#security-features)).

> **Who is it for?** Developers who keep bots, small APIs, workers or local tools running
> on a Windows PC and want a clear dashboard instead of a pile of terminal windows.

---

## Highlights

- 🧩 **Zero-config project manager** — add a `script` and a `cwd`, run it, done.
- 📊 **Live metrics** — per-project CPU and RAM for the whole process tree, with smooth sparklines.
- 📜 **Real-time logs** — stdout, stderr and panel messages in one view with search and filters.
- 🧠 **Per-project memory limit** — each Node.js process starts with `--max-old-space-size`, editable from the UI.
- 🐍 **Node.js and Python 3** — pick the runtime in the project dialog; Python runs with `-u` so logs stream live.
- 🛑 **Concurrency limit** — cap how many projects run at once (default `5`).
- 🔒 **Hardened local API** — session cookies, Origin and Host checks, safe uploads, system folder protection.
- 🖥️ **Desktop wrapper** — optional WebView2 window, tray icon, Windows error toasts and autostart.
- 🌍 **Bilingual UI** — Arabic (RTL) and English (LTR), dark and light themes.
- 📦 **Fully offline** — no CDN, no telemetry, no admin rights required.

---

## Key Features

### Process management
- Start, stop and restart projects from the panel or the API.
- Clean process-tree shutdown: `taskkill /PID <pid> /T /F` on Windows, process-group
  signals (`SIGTERM`, then `SIGKILL`) on POSIX.
- Automatic crash recovery with exponential backoff, jitter and attempt limits.
- Stable-uptime timer resets the retry counter after a project stays up long enough.
- Graceful shutdown options when closing the manager.

### Monitoring and alerts
- CPU, memory, process count, uptime and restart counters per project.
- Resource alerts when a project crosses `alerts.memoryMB` or `alerts.cpuPercent`.
- Optional automatic restart on alert defined by `alerts.autoRestart`, which is
  **disabled by default**, with a per-project cooldown.
- Error detection from logs (`EADDRINUSE`, `MODULE_NOT_FOUND`, `EACCES`/`EPERM`).

### Logs
- Live log view over WebSocket with stdout / stderr / system filters and search.
- Log files per project on disk, rotated by size, file count and age.
- Configurable `logs.tailLines` for the number of lines loaded when opening a project.

### Adding projects
- Add, edit and delete projects from the UI.
- Upload a single `.js`, `.mjs`, `.cjs` or `.py` file (up to 5 MB).
- Upload a project folder (up to 80 files, 15 MB) into `uploads/<name>-<hash>/`.
- Run an existing folder on your PC with entry-file detection (`index.js` / `index.mjs` / `index.cjs` / `index.py`,
  or `package.json` → `main`). The path field autocompletes from your recent folders and
  shows up to 4 suggestions at a time with scrolling.
- Choose the runtime per project: `node` (default) or `python` (Python 3, found via `py -3` or `python` on PATH).

### Desktop experience (optional)
- `NodeHostPanel.exe` runs the panel in a WebView2 window.
- Tray icon shows CPU, RAM and uptime on hover, with quick actions in its menu.
- Single tray instance guard, manager restart watchdog and Windows toast notifications.
- Optional autostart with Windows through Startup shortcuts.

### System Center
- Panel section powered by `GET /api/system` with runtime information, server flags,
  project counts, recent events and security warnings. The panel was redesigned as a
  440px drawer that opens over the UI without horizontal scrolling.
- **Status banner** at the top: green "All systems running", orange "N alerts", or red
  "Issue needs attention", with the reason that caused it.
- **Four metric tiles** in a 2×2 grid: CPU, memory, panel memory and projects, each with
  a progress bar and a status icon. Thresholds: memory ≥85% warning / ≥95% critical,
  CPU ≥80% warning / ≥95% critical.
- **"Needs attention"** list: cards with a severity icon, a bold one-line title, a short
  description and action buttons (critical first, then warnings). Shows a green
  "No issues right now" line when empty. The System Center button and the shield icon in
  the header carry a badge with the total number of attention items ("9+" over 9).
- **Five collapsible sections** (Security, Services, Logs & diagnostics, App info, About
  EarthHost), closed by default and remembered while the panel is open. Each section has
  a status dot and a one-line summary.
- **Footer**: copy the diagnostic report (includes overall status, alerts and all five
  sections; never passwords or tokens) plus a "Last update HH:MM:SS" stamp.
- **Live data**: auto-refresh every 10 seconds without flicker or scroll jumps; smooth
  120–200ms transitions for show/hide and section open/close.
- **Detail notes**: WebSocket rows are merged into a single "Live connection: connected"
  line, the version is shown once, technical values are isolated for correct RTL display,
  and long values are truncated with an ellipsis and a tooltip.
- Warnings cover missing password (`NO_PASSWORD`, shown as a warning, not critical),
  network exposure (`NETWORK_EXPOSED`), crashed projects (`PROJECT_CRASHED`), active
  alerts, allowed hosts, running from any folder and more.

### Interface
- Arabic and English UI with RTL/LTR support, dark and light themes.
- Bundled fonts (IBM Plex Sans Arabic, JetBrains Mono) and Lottie stickers.
- **Cursor glow**: a soft light follows the pointer above all panels (z-index 65). It uses
  a 280px blurred main circle and a 380px halo, with `screen` blend in dark theme and
  `multiply` blend in light theme. It stays on top of the System Center drawer and its
  backdrop.

---

## Screenshots

> All images below are real captures of EarthHost running the demo configuration
> (`demo.config.json`, port `3790`).

![EarthHost dashboard in dark theme](docs/screenshots/dashboard-dark.png)

| Light theme | System Center |
| --- | --- |
| ![EarthHost dashboard in light theme](docs/screenshots/dashboard-light.png) | ![System Center panel](docs/screenshots/system-center.png) |

> The System Center screenshot shows the redesigned drawer: status banner, four metric
> tiles, the "needs attention" cards and the collapsible sections. The New project
> screenshot shows the folder path autocomplete with up to four suggestions.

![Add project dialog with the memory limit control](docs/screenshots/add-project.png)

![New project dialog with folder path suggestions](docs/screenshots/new-project-paths.png)

### Demo GIF

![Tour of the panel: switching projects, start/stop, System Center and light theme](docs/screenshots/demo.gif)

---

## System Requirements

| Requirement | Details |
| --- | --- |
| **Operating system** | Windows 10 or Windows 11 (the desktop launcher, tray icon and some security rules target Windows) |
| **Node.js** | 20 or newer (`"engines": { "node": ">=20" }`) |
| **Administrator rights** | Not required |
| **WebView2 Runtime** | Needed only for the `NodeHostPanel.exe` window. It ships with Windows 11 and most Windows 10 installations |
| **.NET Framework 4.x** | Needed only to build `NodeHostPanel.exe` (`csc.exe` ships with Windows, no download) |
| **Runtime network** | None. All assets are local files |

---

## Installation

### From source

```powershell
git clone https://github.com/ar5594/EarthHost.git
cd EarthHost
npm install
copy config.example.json config.json
npm start
```

Then open <http://127.0.0.1:3789>.

If `config.json` does not exist, the server creates an empty one on first run. When
starting from GitHub, copy `config.example.json` to `config.json` as a starting point.

### Desktop window (optional)

Build `NodeHostPanel.exe` (displayed name inside the app: **EarthHost**):

```powershell
npm run build:exe
```

The script compiles `scripts/launcher/NodeHostPanel.cs` with the `csc.exe` that ships
with Windows and copies the WebView2 DLLs from `lib/webview2/` next to the executable.
No internet access is needed for the build.

**Download the release exe (no install):** the `NodeHostPanel.exe` asset on the
[Releases](https://github.com/ar5594/EarthHost/releases) page is standalone. If it runs
without `server.js` next to it, it extracts the bundled app to
`%LOCALAPPDATA%\EarthHost\app-1.0.0` and starts it from there. You still need Node.js 20+
and the WebView2 Runtime. The `EarthHost-win64-portable.zip` asset is the same app as a
plain zip (no auto-extract).

### Windows installer (EarthHostSetup.exe)

`EarthHostSetup.exe` on the [Releases](https://github.com/ar5594/EarthHost/releases) page
installs EarthHost like a normal Windows app:

- License agreement page (accept to continue).
- Choose the install folder (default `%LOCALAPPDATA%\Programs\EarthHost`; no admin rights).
- Progress bar while the files are extracted.
- Shortcuts on the Desktop and Start Menu (`EarthHost` and `Uninstall EarthHost`), and an
  optional startup shortcut ("Start EarthHost with Windows").
- Register in **Apps & features** (HKCU uninstall entry) with an uninstaller.
- Option to launch EarthHost when setup finishes.

Build it locally with:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/build-installer.ps1
```

Silent install: `EarthHostSetup.exe /S /D=C:\path\to\folder`. Silent uninstall:
`uninstall.exe /uninstall /S`.

| Command | Effect |
| --- | --- |
| `NodeHostPanel.exe` | Starts the manager, opens the panel window and keeps the tray icon |
| `NodeHostPanel.exe --no-browser` | Starts the manager and tray without opening a window |
| `NodeHostPanel.exe --no-tray` | Starts the manager and window without the tray icon |
| `NodeHostPanel.exe --toast-test` | Sends a sample Windows notification |

Alternative configuration paths:

```powershell
node server.js --config path\to\my-config.json
$env:PANEL_CONFIG = "path\to\my-config.json"; node server.js
```

Other server flags: `--open` opens the browser after start (`npm run start:open`).

### Start with Windows (optional)

```powershell
npm run autostart:install     # adds a shortcut to the Startup folder
npm run autostart:uninstall   # removes it
```

---

## Quick Start

1. **Start the panel**

   ```powershell
   npm start
   ```

2. **Add a project** from the UI: click **New project**, pick a script file, a project
   folder, or an existing local folder, set the memory limit if needed, and save.
   The project appears in the sidebar with live status, metrics and logs.

3. **Or edit `config.json`** (see [Configuration Reference](#configuration-reference)):

   ```json
   {
     "projects": [
       {
         "id": "my-bot",
         "name": "My Bot",
         "script": "index.js",
         "cwd": "C:\\Users\\me\\Desktop\\my-bot",
         "memoryLimitMB": 512,
         "autoStart": true
       }
     ]
   }
   ```

4. **Try the bundled examples**

   ```powershell
   node server.js --config demo.config.json
   ```

   This starts the panel on port `3790` with three demo projects from `examples/`:
   `website` (small HTTP server on port `43101`), `worker` (logging worker that spawns a
   child process) and `unstable` (crashes after 4 seconds to demonstrate backoff restarts).

5. **Control a project from PowerShell**

   ```powershell
   Invoke-RestMethod -Method Post http://127.0.0.1:3789/api/projects/website-demo/restart
   Invoke-RestMethod http://127.0.0.1:3789/api/projects/website-demo/logs?lines=50
   ```

---

## Configuration Reference

EarthHost reads `config.json` from the panel folder (or `--config` / `PANEL_CONFIG`).
All fields are optional and normalized with safe defaults. Missing values are filled
automatically the next time the file is saved.

### Server, monitoring, logs and limits

| Field | Description | Default |
| --- | --- | --- |
| `server.host` | Listen address. `127.0.0.1` = local machine only | `127.0.0.1` |
| `server.port` | Panel HTTP port | `3789` |
| `server.password` | Optional password. Required when `server.host` is not loopback | `""` |
| `server.allowedHosts` | Domains accepted in the `Host` header while listening on loopback (for a reverse proxy on the same machine). Requires `server.password` | `[]` |
| `monitor.intervalMs` | Metrics sampling interval (1000–60000) | `2500` |
| `monitor.treeRefreshMs` | Process-tree refresh interval | `10000` |
| `logs.directory` | Log directory, relative to the panel folder | `logs` |
| `logs.maxFileSizeMB` | Max log file size before rotation | `5` |
| `logs.maxFiles` | Rotated files kept per project | `4` |
| `logs.maxDays` | Log retention in days | `14` |
| `logs.tailLines` | Lines loaded when opening a log | `1000` |
| `limits.maxRunningProjects` | Max projects running at the same time (`0` = no limit) | `5` |
| `limits.allowSystemFolders` | Allow running sensitive system folders such as `C:\Windows` and `Program Files` | `false` |

### Project fields (`projects[]`)

| Field | Description | Default |
| --- | --- | --- |
| `id` | Unique ID: lowercase letters, digits, `-` and `_` | generated from `name` |
| `name` | Display name | required |
| `runtime` | Runtime: `node` or `python` (Python 3) | `node` |
| `script` | Entry file, e.g. `index.js` or `app.py` | required |
| `cwd` | Working directory. Relative paths resolve from the panel folder | `.` |
| `memoryLimitMB` | Node.js heap limit passed as `--max-old-space-size`. `0` = no limit. Ignored for Python | `512` |
| `args` | Command-line arguments passed to the script (max 200) | `[]` |
| `env` | Extra environment variables (valid `KEY=VALUE` names only) | `{}` |
| `autoStart` | Start automatically when the manager starts | `false` |
| `restart.enabled` | Restart after a crash | `true` |
| `restart.maxAttempts` | Max automatic attempts before giving up (`0`–`100`) | `8` |
| `restart.initialDelayMs` / `restart.maxDelayMs` | Exponential backoff start and cap | `1000` / `30000` |
| `restart.resetAfterMs` | Stable uptime that resets the attempt counter | `60000` |
| `alerts.memoryMB` | Soft memory alert threshold (`0` = off) | `0` |
| `alerts.cpuPercent` | Soft CPU alert threshold (`0` = off) | `0` |
| `alerts.autoRestart` | Restart when an alert threshold is crossed | `false` |
| `alerts.cooldownMs` | Minimum delay between alert restarts | `120000` |

### Full project example

```json
{
  "id": "api-worker",
  "name": "API Worker",
  "script": "index.js",
  "cwd": "C:\\Users\\me\\projects\\api-worker",
  "memoryLimitMB": 1024,
  "args": ["--verbose"],
  "env": { "NODE_ENV": "production", "PORT": "4500" },
  "autoStart": true,
  "restart": {
    "enabled": true,
    "maxAttempts": 8,
    "initialDelayMs": 1000,
    "maxDelayMs": 30000,
    "resetAfterMs": 60000
  },
  "alerts": {
    "memoryMB": 900,
    "cpuPercent": 80,
    "autoRestart": false,
    "cooldownMs": 120000
  }
}
```

A complete starter file with three demo projects lives in
[`config.example.json`](config.example.json).

---

## Memory and Resource Management

### Hard memory limit per project

Every Node.js project is started with `--max-old-space-size=<memoryLimitMB>` when the
limit is greater than `0`. This caps the V8 heap of that process. Python projects ignore
this field; the dialog hides it when the runtime is Python.

- **Default:** `512` MB for every project, including projects loaded from older configs.
- **Per project:** set `memoryLimitMB` in `config.json`, the API, or the project dialog.
- **Disable:** set `memoryLimitMB` to `0`.
- **UI:** the project dialog has a stepper (`−` / `+`, step 256 MB) with presets
  `2048`, `1024`, `512`, `256` and **No limit**. The current limit is shown under
  the memory metric of the selected project.
- **Precedence:** command-line flags override `NODE_OPTIONS`, so the configured limit
  wins over any `--max-old-space-size` set in `NODE_OPTIONS`.
- **Editing:** changing the limit saves the project and restarts it if it was running.
- **Scope:** the flag limits the V8 heap only. Buffers, native addons and child
  processes have their own memory outside this cap.

### Live metrics and soft alerts

- CPU and memory are sampled for the whole process tree (`pidusage` + `pidtree`).
- `alerts.memoryMB` and `alerts.cpuPercent` are soft thresholds: crossing them marks
  the project and raises an alert after two consecutive samples.
- Alerts never restart a project unless `alerts.autoRestart` is explicitly `true`.
  That option is `false` by default.

```json
"memoryLimitMB": 512,
"alerts": { "memoryMB": 420, "cpuPercent": 85, "autoRestart": false }
```

---

## Concurrent Projects Limit

`limits.maxRunningProjects` caps how many projects can be in `running` or `starting`
state at the same time.

- **Default:** `5`. Set `0` for unlimited.
- **Single start:** extra starts are rejected with HTTP `409` and code `MAX_RUNNING`,
  for example: *"تم الوصول إلى الحد الأقصى للمشاريع العاملة (5)…"*.
- **Existing projects are never stopped automatically** to make room.
- **Start all:** starts projects until the limit is reached and writes a system log
  line for each skipped project explaining why it did not start.
- **Autostart and local folders:** startup of `autoStart` projects and the
  "run a local folder" action respect the same limit.
- **Change it:** edit `limits.maxRunningProjects` in `config.json` and restart the
  manager.

```json
"limits": {
  "maxRunningProjects": 3,
  "allowSystemFolders": false
}
```

---

## Security Features

EarthHost is local-first, but it still exposes a management API, so the server applies
several layers of protection.

| Area | Protection |
| --- | --- |
| **Network exposure** | Listens on `127.0.0.1` by default. A non-loopback host requires `server.password` |
| **Password (optional)** | Session cookie issued after login; random per-run HMAC token; `HttpOnly`, `SameSite=Strict`; failed logins limited to 12 per 5 minutes per IP |
| **Missing password** | Shown as a warning in the terminal and in System Center (`NO_PASSWORD`) |
| **CSRF / Origin** | `Origin` must match the `Host` header on every state-changing request, including `/api/login` and `/api/logout` |
| **DNS rebinding** | Only loopback `Host` names or domains listed in `server.allowedHosts` are accepted |
| **Proxy headers** | Requests with `X-Forwarded-For`, `X-Real-IP` or `Forwarded` are not treated as local; `/api/events` then needs a valid session |
| **Security headers** | Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` |
| **Uploads** | Stored in a new `uploads/<name>-<hash>/` folder; single files use `flag: 'wx'` and a strict name check |
| **Upload path validation** | Rejects `..`, absolute paths, Windows reserved names (`CON`, `NUL`, `AUX`, `COM1`…), alternate data streams (`a:b`), trailing dots/spaces and control characters |
| **System folders** | `C:\Windows`, `Program Files`, `ProgramData`, `System Volume Information`, drive roots and the home root are blocked by default (`SYSTEM_FOLDER`). Normal folders such as Desktop or Documents stay allowed. Override with `limits.allowSystemFolders: true` |
| **Process spawning** | `spawn` with an argument array; no shell is involved |
| **Request size** | JSON bodies capped (256 KB default, 24 MB for uploads); WebSocket payload capped at 256 KB |
| **Optional tracing** | Disabled unless `LOGMOTH_INSTANCE_URL` (HTTPS) and `LOGMOTH_INGEST_KEY` are set; see [`lib/logmoth-trace.js`](lib/logmoth-trace.js) |

> [!NOTE]
> The panel speaks HTTP. If you expose it to a network, put it behind a reverse proxy
> with HTTPS and use a password you do not reuse elsewhere.

More details live in [`lib/http-server.js`](lib/http-server.js) and
[`lib/util.js`](lib/util.js).

---

## Architecture

```mermaid
flowchart LR
  UI["Browser or WebView2 window"] -->|HTTP + WebSocket /ws| HTTP["PanelHttpServer<br/>lib/http-server.js"]
  HTTP --> CFG["ConfigStore<br/>lib/config-store.js"]
  HTTP --> MAN["ProjectManager<br/>lib/manager.js"]
  MAN --> PROJ["Project<br/>lib/project.js"]
  PROJ --> NODE["Node.js process<br/>spawn + --max-old-space-size"]
  NODE --> LOGS["LogStore + LogWriter<br/>lib/log-store.js · log-writer.js"]
  PROJ --> LOGS
  MET["MetricsCollector<br/>pidusage + pidtree"] --> MAN
  SHELL["NodeHostPanel.exe<br/>WebView2 · tray · toasts"] -->|starts and supervises| HTTP
  HTTP -->|/api/system, /api/events| SHELL
```

- `server.js` wires the config store, manager, metrics collector and HTTP server.
- `ProjectManager` owns project lifecycles, the concurrency limit and system-folder checks.
- `Project` spawns one Node.js process, streams logs, tracks restarts and evaluates alerts.
- `PanelHttpServer` serves the static UI, the REST API and the `/ws` WebSocket channel.
- `MetricsCollector` samples the process trees and pushes snapshots to the manager.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| Runtime | Node.js ≥ 20, ES modules |
| HTTP & WebSocket | `node:http`, [`ws`](https://www.npmjs.com/package/ws) |
| Process metrics | [`pidtree`](https://www.npmjs.com/package/pidtree), [`pidusage`](https://www.npmjs.com/package/pidusage) |
| Frontend | Vanilla HTML, CSS and JavaScript (no framework, no bundler) |
| UI assets | Local Lottie animations (`lottie-web` 5.12.2 light), inline Lucide icons, IBM Plex Sans Arabic and JetBrains Mono fonts |
| Desktop launcher | C# WinForms + WebView2, compiled with the `csc.exe` that ships with Windows |
| Tests | `node:test` (`npm test`) |

---

## Project Structure

```text
earthhost/
├─ server.js                    # Entry point: manager + HTTP + metrics
├─ config.example.json          # Starter configuration with demo projects
├─ demo.config.json             # Demo configuration on port 3790
├─ lib/
│  ├─ manager.js                # Project lifecycles, concurrency limit, folder guard
│  ├─ project.js                # Start/stop/restart, logs, alerts, process tree kill
│  ├─ metrics.js                # CPU/RAM sampling via pidusage/pidtree
│  ├─ http-server.js            # HTTP + WebSocket + API + auth + uploads
│  ├─ config-store.js           # Load, normalize and save config.json
│  ├─ log-store.js              # In-memory log ring buffer
│  ├─ log-writer.js             # Log file writing and rotation
│  ├─ line-splitter.js          # Splits process output into lines
│  ├─ logmoth-trace.js          # Opt-in request tracing (disabled by default)
│  ├─ util.js                   # Shared helpers and validation
│  └─ webview2/                 # WebView2 DLLs for the desktop launcher build
├─ public/
│  ├─ index.html / app.js / styles.css / theme-init.js
│  ├─ login.html / login.js     # Password page (optional)
│  ├─ favicon.png
│  └─ assets/
│     ├─ i18n.js                # Arabic/English strings
│     ├─ README.md              # Asset licenses and credits
│     ├─ host-panel-logo.png|gif
│     ├─ fonts/                 # IBM Plex Sans Arabic + JetBrains Mono
│     ├─ js/lottie_light.min.js
│     └─ stickers/              # Original Lottie stickers
├─ scripts/
│  ├─ launcher/NodeHostPanel.cs # Windows launcher: WebView2 window + tray + toasts
│  ├─ launcher/app.ico
│  ├─ build-exe.ps1
│  ├─ install-autostart.ps1 / uninstall-autostart.ps1
│  └─ start-hidden.vbs
├─ examples/                    # Demo projects: website, worker, unstable
├─ test/security.test.js        # API, auth, upload and limit tests
├─ tests/logmoth-trace.test.mjs # Offline trace queue tests
├─ docs/screenshots/            # UI screenshots and demo GIF for this README
├─ LICENSE
└─ package.json
```

---

## API Overview

All routes are served on `http://127.0.0.1:3789` by default. When a password is set,
every route except `/api/health`, `/api/login`, `/api/logout` and local `/api/events`
requests needs the `panel_session` cookie.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Basic health check (`ok`, uptime, time) |
| `GET` | `/api/state` | Full project state and configuration snapshot |
| `GET` | `/api/system` | Runtime, server flags, warnings, counts and recent events (no secrets) |
| `GET` | `/api/events?since=<id>` | Error events for Windows notifications |
| `POST` | `/api/projects` | Add a project |
| `PUT` | `/api/projects/:id` | Update a project |
| `DELETE` | `/api/projects/:id` | Delete a project |
| `GET` | `/api/projects/:id/config` | Project definition snapshot |
| `POST` | `/api/projects/:id/start` | Start a project |
| `POST` | `/api/projects/:id/stop` | Stop a project |
| `POST` | `/api/projects/:id/restart` | Restart a project |
| `GET` | `/api/projects/:id/logs?lines=<n>` | Tail buffered logs |
| `DELETE` | `/api/projects/:id/logs` | Clear buffered logs |
| `POST` | `/api/run-folder` | Run an existing local folder |
| `POST` | `/api/uploads` | Upload one script or a folder (base64 JSON) |
| `POST` | `/api/actions/start-all` | Start projects up to the running limit |
| `POST` | `/api/actions/stop-all` | Stop all projects |
| `POST` | `/api/actions/restart-all` | Restart all projects |
| `POST` | `/api/shutdown` | Shut down the manager (`stopAll: false` keeps projects running) |
| `POST` | `/api/login` / `/api/logout` | Session login / logout |

### WebSocket

Connect to `ws://127.0.0.1:3789/ws`. The server sends `hello` (state, config, version),
`project`, `metrics`, `logs`, `alert`, `config` and `shutdown` messages. Clients can send
`ping`, `subscribe` (`projectId`), `unsubscribe` and `tail` (`projectId`, `lines`).

### Common error codes

| HTTP | Code | Meaning |
| --- | --- | --- |
| `400` | `BAD_UPLOAD_PATH` | Unsafe or invalid upload file name/path |
| `403` | `SYSTEM_FOLDER` | Target folder is a protected system folder |
| `403` | — | Foreign `Origin` or disallowed `Host` header |
| `409` | `MAX_RUNNING` | Running-projects limit reached |
| `401` | `login: true` | Session required |

### Examples

```powershell
# Add a project
$body = @{
  id = "my-bot"
  name = "My Bot"
  script = "index.js"
  cwd = "C:\Users\me\Desktop\my-bot"
  memoryLimitMB = 512
} | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri http://127.0.0.1:3789/api/projects `
  -ContentType "application/json" -Body $body

# Start it, then read its state
Invoke-RestMethod -Method Post http://127.0.0.1:3789/api/projects/my-bot/start
Invoke-RestMethod http://127.0.0.1:3789/api/state

# System Center report
Invoke-RestMethod http://127.0.0.1:3789/api/system
```

---

## Testing

The repository uses the built-in Node.js test runner; no extra test framework is
installed.

```powershell
npm test
```

- `test/security.test.js` starts temporary panels on random loopback ports and covers
  DNS-rebinding protection, password sessions, `/api/events` proxy rules,
  `allowedHosts`, `/api/system`, atomic config updates, memory limits, the concurrent
  project limit, system-folder blocking, upload name validation and Origin checks on
  login/logout.
- `tests/logmoth-trace.test.mjs` checks the opt-in trace queue offline (no network).

There is no CI workflow or coverage report in this repository; run the suite locally
before opening a pull request.

---

## Troubleshooting and FAQ

| Problem | Fix |
| --- | --- |
| Port 3789 is already in use | Change `server.port` in `config.json` |
| A project shows `crashed` immediately | Check the stderr lines; usually `cwd` or `script` is wrong |
| No metrics appear | Wait for `monitor.intervalMs` (2.5 s). The project must be `running` |
| `MAX_RUNNING` when starting a project | The running limit is reached. Stop a project or raise `limits.maxRunningProjects` |
| `SYSTEM_FOLDER` when adding a project | The folder is protected. Use a normal project folder, or set `limits.allowSystemFolders: true` |
| Upload says `BAD_UPLOAD_PATH` | Rename the file: no `CON`/`NUL`/`COM1` names, no `:`, no trailing dot or space |
| The panel will not start on a network address | A password is required for non-loopback hosts |
| The exe window does not open | Keep `NodeHostPanel.exe` next to `server.js`, install Node.js 20+ and the WebView2 Runtime |
| Forgot the password | Stop the manager and edit `server.password` in `config.json` |
| A project needs more than 512 MB | Raise `memoryLimitMB` in the project dialog or `config.json` |
| Logs take too much space | Lower `logs.maxFileSizeMB`, `logs.maxFiles` or `logs.maxDays` |

---

## Contributing

Pull requests and issues are welcome.

1. Fork the repository and create a branch from `main`.
2. Keep changes focused. Do not edit `config.json`, `logs/`, `uploads/` or build output.
3. Run `npm test` before opening a pull request.
4. Do not add runtime dependencies without a clear reason; the project aims to stay lean
   and fully offline.
5. New UI text must be added to both Arabic and English in
   [`public/assets/i18n.js`](public/assets/i18n.js).
6. Third-party assets need a compatible license and an entry in
   [`public/assets/README.md`](public/assets/README.md).

---

## License

EarthHost is released under the [MIT License](LICENSE).

Third-party assets keep their own licenses:

| Asset | Path | License |
| --- | --- | --- |
| IBM Plex Sans Arabic | `public/assets/fonts/` | SIL Open Font License 1.1 |
| JetBrains Mono | `public/assets/fonts/` | SIL Open Font License 1.1 |
| lottie-web 5.12.2 (light) | `public/assets/js/lottie_light.min.js` | MIT |
| Lucide icons | inlined in `public/*.html` | ISC |
| Lottie stickers | `public/assets/stickers/` | CC0 1.0 (original) |

Full details: [`public/assets/README.md`](public/assets/README.md).

---

<div align="center">
<a href="#table-of-contents">↑ Back to top</a>
</div>
