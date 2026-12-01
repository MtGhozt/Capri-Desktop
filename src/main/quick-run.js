'use strict';

// The real Windows side of quick-command.js (PowerShell, ping, DNS, HTTPS, winget). Local only,
// no external modules. Not unit-tested: needs real Windows (not verified by eye).

const os = require('node:os');
const dns = require('node:dns');
const https = require('node:https');
const { execFile, spawn } = require('node:child_process');
const { powershell } = require('./pc-actions');

const UTF8 = '[Console]::OutputEncoding=[Text.Encoding]::UTF8;';
const ps = (script, timeout = 15_000) => powershell(UTF8 + script, { timeout });
const psJson = async (script, timeout) => {
  const out = await ps(script, timeout);
  return out ? JSON.parse(out) : null;
};
const IPV4 = /^\d{1,3}(?:\.\d{1,3}){3}$/;
const HOST = 'www.cloudflare.com';

const WINDOWS = `Add-Type -AssemblyName System.Windows.Forms
Add-Type -TypeDefinition @"
using System; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class CapriLost {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc p, IntPtr l);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern int GetWindowTextLength(IntPtr h);
  [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr h, uint c);
  [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out RECT r);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr h, IntPtr a, int x, int y, int w, int hh, uint f);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int s);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int L, T, R, B; }
  public static int Rescue(int[][] screens, int wx, int wy, int ww, int wh) {
    int moved = 0;
    EnumWindows((h, l) => {
      if (!IsWindowVisible(h) || IsIconic(h) || GetWindowTextLength(h) == 0 || GetWindow(h, 4) != IntPtr.Zero) return true;
      if ((GetWindowLong(h, -20) & 0x80) != 0) return true;
      int cloaked; DwmGetWindowAttribute(h, 14, out cloaked, 4); if (cloaked != 0) return true;
      RECT r; if (!GetWindowRect(h, out r)) return true;
      int w = r.R - r.L, hh = r.B - r.T; if (w <= 0 || hh <= 0) return true;
      foreach (var s in screens) if (r.L < s[2] && r.R > s[0] && r.T < s[3] && r.B > s[1]) return true;
      int nw = Math.Min(w, ww), nh = Math.Min(hh, wh);
      SetWindowPos(h, IntPtr.Zero, wx + (ww - nw) / 2, wy + (wh - nh) / 2, nw, nh, 0x0004 | 0x0010);
      moved++; return true;
    }, IntPtr.Zero);
    return moved;
  }
}
"@
$s = [System.Windows.Forms.Screen]::AllScreens | ForEach-Object { ,@($_.Bounds.Left, $_.Bounds.Top, $_.Bounds.Right, $_.Bounds.Bottom) }
$w = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
[CapriLost]::Rescue([int[][]]$s, $w.X, $w.Y, $w.Width, $w.Height)`;

const STARTUP = `$o = @()
foreach ($h in 'HKCU','HKLM') {
  $p = "$($h):\\Software\\Microsoft\\Windows\\CurrentVersion"
  $a = Get-ItemProperty "$p\\Explorer\\StartupApproved\\Run" -ErrorAction SilentlyContinue
  foreach ($n in (Get-Item "$p\\Run" -ErrorAction SilentlyContinue).Property) {
    $v = $a.$n; if (-not $v -or ($v[0] % 2 -eq 0)) { $o += $n }
  }
}
foreach ($d in "$env:APPDATA\\Microsoft\\Windows\\Start Menu\\Programs\\Startup", "$env:ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Startup") {
  Get-ChildItem $d -File -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne 'desktop.ini' } | ForEach-Object { $o += $_.BaseName }
}
ConvertTo-Json -InputObject @($o) -Compress`;

const TEMP_SIZES = `$t = (Get-ChildItem $env:TEMP -Recurse -Force -File -ErrorAction SilentlyContinue | Measure-Object Length -Sum).Sum
$b = (New-Object -ComObject Shell.Application).NameSpace(10).Items() | ForEach-Object { $_.Size } | Measure-Object -Sum
ConvertTo-Json -Compress @{ temp = [double]$t; bin = [double]$b.Sum }`;

// only %TEMP% files untouched for a day (in-use ones just fail and stay), then the recycle bin
const CLEAN = `if (-not $env:TEMP -or $env:TEMP.Length -lt 10) { exit 1 }
$cut = (Get-Date).AddDays(-1)
Get-ChildItem $env:TEMP -Recurse -Force -File -ErrorAction SilentlyContinue | Where-Object { $_.LastWriteTime -lt $cut } | Remove-Item -Force -ErrorAction SilentlyContinue
Clear-RecycleBin -Force -ErrorAction SilentlyContinue`;

const BRIGHT = "Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightness -ErrorAction Stop | Select-Object -First 1 -ExpandProperty CurrentBrightness";

const pexec = (file, args, opts = {}) => new Promise((resolve, reject) => {
  execFile(file, args, { windowsHide: true, encoding: 'utf8', ...opts }, (err, out) => (err ? reject(err) : resolve(String(out || ''))));
});

const runners = {
  cores: os.cpus().length,
  processes: () => psJson(
    "Get-CimInstance Win32_PerfFormattedData_PerfProc_Process | ForEach-Object { [pscustomobject]@{ n = $_.Name; c = $_.PercentProcessorTime; m = $_.WorkingSetPrivate } } | ConvertTo-Json -Compress",
    25_000,
  ).then((rows) => (Array.isArray(rows) ? rows : rows ? [rows] : [])),

  adapter: () => Object.values(os.networkInterfaces()).flat()
    .some((i) => i && !i.internal && i.family === 'IPv4' && !i.address.startsWith('169.254.')),
  gateway: async () => {
    const ip = await ps("(Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric | Select-Object -First 1).NextHop");
    return IPV4.test(ip) && ip !== '0.0.0.0' ? ip : null;
  },
  ping: async (ip) => IPV4.test(ip) && /TTL=/i.test(await pexec('ping', ['-n', '1', '-w', '1500', ip], { timeout: 5000 })),
  dns: () => new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), 4000);
    dns.lookup(HOST, (err) => { clearTimeout(t); resolve(!err); });
  }),
  https: () => new Promise((resolve) => {
    const req = https.request({ method: 'HEAD', host: HOST, path: '/', timeout: 4000 }, (res) => { res.resume(); resolve(true); });
    req.on('timeout', () => { req.destroy(); resolve(false); });
    req.on('error', () => resolve(false));
    req.end();
  }),

  startup: async () => (await psJson(STARTUP)) || [],
  offscreen: async () => Number(await ps(WINDOWS, 20_000)) || 0,

  getBrightness: async () => {
    try { const v = Number(await ps(BRIGHT)); return Number.isFinite(v) ? v : null; } catch { return null; }
  },
  setBrightness: (level) => ps(
    `Invoke-CimMethod -InputObject (Get-CimInstance -Namespace root/WMI -ClassName WmiMonitorBrightnessMethods | Select-Object -First 1) -MethodName WmiSetBrightness -Arguments @{ Timeout = 1; Brightness = ${Math.round(level)} } | Out-Null`,
  ),

  tempSizes: async () => {
    const got = (await psJson(TEMP_SIZES, 60_000)) || {};
    return { temp: got.temp || 0, bin: got.bin || 0 };
  },
  cleanTemp: () => ps(CLEAN, 120_000),

  wingetAvailable: () => pexec('winget', ['--version'], { timeout: 8000 }).then(() => true, () => false),
  wingetList: () => pexec('winget', ['upgrade', '--accept-source-agreements'], { timeout: 90_000, maxBuffer: 4 * 1024 * 1024 }),
  wingetUpgrade: () => {
    spawn('cmd.exe', ['/c', 'start', 'Capri winget', 'powershell.exe', '-NoExit', '-Command',
      'winget upgrade --all --accept-package-agreements --accept-source-agreements'], { detached: true, stdio: 'ignore' }).unref();
  },
};

module.exports = { runners };
