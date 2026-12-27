const { spawn } = require('node:child_process');

// Lanza un guion de PowerShell y entrega cada línea JSON que imprime.
function ejecutar(guion, { env = {}, linea, error } = {}) {
  const cabecera = "$ErrorActionPreference='SilentlyContinue';$ProgressPreference='SilentlyContinue';[Console]::OutputEncoding=New-Object Text.UTF8Encoding $false;\n";
  const codigo = Buffer.from(cabecera + guion, 'utf16le').toString('base64');
  const hijo = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-STA', '-EncodedCommand', codigo], {
    windowsHide: true, env: { ...process.env, ...env, SC_PADRE: String(process.pid) }, stdio: ['ignore', 'pipe', 'ignore'],
  });
  let resto = '';
  hijo.stdout.setEncoding('utf8');
  hijo.stdout.on('data', (t) => {
    const partes = (resto + t).split(/\r?\n/);
    resto = partes.pop();
    for (const p of partes) {
      if (!p.trim()) continue;
      let d; try { d = JSON.parse(p); } catch { continue; }
      linea?.(d);
    }
  });
  const fin = new Promise((ok) => {
    hijo.on('error', (e) => { error?.(e); ok(-1); });
    hijo.on('close', (c) => ok(c));
  });
  return { hijo, fin };
}
module.exports = { ejecutar };
