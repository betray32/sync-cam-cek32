// Cámaras en modo MTP: Windows no les asigna letra, así que se leen con el Shell.
const fs = require('node:fs');
const path = require('node:path');
const { t } = require('../shared/idiomas');
const crypto = require('node:crypto');
const { ejecutar } = require('./ps');

const LISTAR = `
$s=New-Object -ComObject Shell.Application; $z=[DateTime]'1970-01-01'
function Leer($carpeta,$padres,$nivel,$alma){
  if($nivel -gt 12){return}
  foreach($i in $carpeta.Items()){
    if($i.IsFolder -and $i.Path -notmatch '\\.(zip|cab|7z)$'){ $al=if($nivel -eq 0){$i.Name}else{$alma}; Leer $i.GetFolder ($padres+@($i.Path)) ($nivel+1) $al; continue }
    $n=[string]$i.ExtendedProperty('System.FileName'); if(-not $n){$n=$i.Name}
    $t=[double]$i.ExtendedProperty('System.Size'); if(-not $t){$t=[double]$i.Size}
    $f=$i.ModifyDate; if($f.Year -lt 1980){ $f=(Get-Date) }
    @{ruta=$i.Path;almacen=[string]$alma;padres=@($padres);nombre=$n;tamano=$t;fecha=[Math]::Floor(($f.ToUniversalTime()-$z).TotalMilliseconds)} | ConvertTo-Json -Compress
  }
}
$raiz=$s.NameSpace($env:SC_RAIZ)
if(-not $raiz){ foreach($i in $s.NameSpace(17).Items()){ if($i.Path -eq $env:SC_RAIZ){$raiz=$i.GetFolder} } }
if($raiz){ Leer $raiz @() 0 '' }`;

const COPIAR = `
$s=New-Object -ComObject Shell.Application
$a=Get-Content -LiteralPath $env:SC_LISTA -Raw -Encoding UTF8 | ConvertFrom-Json
$c=$s.NameSpace($env:SC_RAIZ)
if(-not $c){ foreach($i in $s.NameSpace(17).Items()){ if($i.Path -eq $env:SC_RAIZ){$c=$i.GetFolder} } }
foreach($p in $a.padres){ $sig=$null; foreach($i in $c.Items()){ if($i.Path -eq $p){$sig=$i.GetFolder;break} }; $c=$sig; if(-not $c){break} }
$ok=$false
if($c){ foreach($i in $c.Items()){ if($i.Path -eq $a.ruta){
  $s.NameSpace($env:SC_DESTINO).CopyHere($i,1556)
  $ult=-1; $quieto=0
  while($quieto -lt 120){
    Start-Sleep -Milliseconds 250
    $f=Get-ChildItem -LiteralPath $env:SC_DESTINO -File | Select-Object -First 1
    $t=if($f){$f.Length}else{-1}
    if($t -ne $ult){$ult=$t;$quieto=0}else{$quieto++}
    if($f -and (($a.tamano -gt 0 -and $t -eq $a.tamano) -or ($a.tamano -le 0 -and $quieto -gt 8))){
      try{ $h=[IO.File]::Open($f.FullName,'Open','Read','None'); $h.Close(); $ok=$true; break }catch{}
    }
  }
  break
}}}
@{ok=$ok} | ConvertTo-Json -Compress`;

async function listar(raiz, cadaUno) {
  await ejecutar(LISTAR, { env: { SC_RAIZ: raiz }, linea: cadaUno }).fin;
}

// Trae un archivo a una carpeta temporal propia y devuelve su ruta local.
async function traer(raiz, a, base, senal) {
  const dir = path.join(base, crypto.randomUUID());
  await fs.promises.mkdir(dir, { recursive: true });
  const lista = dir + '.json';
  await fs.promises.writeFile(lista, JSON.stringify({ ruta: a.ruta, padres: a.padres, tamano: a.tamano }));
  let r;
  const p = ejecutar(COPIAR, { env: { SC_RAIZ: raiz, SC_LISTA: lista, SC_DESTINO: dir }, linea: (d) => { r = d; } });
  const cortar = () => p.hijo.kill();
  senal?.addEventListener('abort', cortar);
  await p.fin;
  senal?.removeEventListener('abort', cortar);
  await fs.promises.rm(lista, { force: true });
  const [nombre] = await fs.promises.readdir(dir);
  if (!r?.ok || !nombre) {
    await fs.promises.rm(dir, { recursive: true, force: true });
    throw new Error(t('La cámara no entregó el archivo. Revisa que siga encendida y conectada.'));
  }
  return path.join(dir, nombre);
}
module.exports = { listar, traer };
