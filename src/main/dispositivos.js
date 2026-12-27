const fs = require('node:fs');
const path = require('node:path');
const { EventEmitter } = require('node:events');
const { ejecutar } = require('./ps');

// Un solo proceso vigila las unidades. La comprobación periódica solo mira las
// letras (no despierta discos dormidos); los detalles se leen cuando algo cambia.
const VIGIA = `
$padre=[int]$env:SC_PADRE; $antes=''; $shell=New-Object -ComObject Shell.Application
while(Get-Process -Id $padre){
  $firma=@(); $mtp=@()
  foreach($d in [IO.DriveInfo]::GetDrives()){
    if($d.DriveType -eq 'Removable'){ $firma+="$($d.Name)$($d.IsReady)" } elseif($d.DriveType -eq 'Fixed'){ $firma+=$d.Name }
  }
  foreach($i in $shell.NameSpace(17).Items()){
    if(-not $i.IsFileSystem -and $i.IsFolder -and $i.Path -match 'usb#|wpdbusenum|swd#'){ $mtp+=@{ruta=$i.Path;nombre=$i.Name}; $firma+=$i.Path }
  }
  $f=$firma -join '|'
  if($f -ne $antes){
    $antes=$f; $usb=@{}; $pnp=@{}; $dd=@{}
    foreach($k in Get-CimInstance Win32_DiskDrive){ $dd[[int]$k.Index]=[string]$k.PNPDeviceID }
    foreach($k in Get-Disk){ foreach($p in (Get-Partition -DiskNumber $k.Number)){ if([int]$p.DriveLetter){ $l="$($p.DriveLetter):"; $pnp[$l]=$dd[[int]$k.Number]; if($k.BusType -in 'USB','SD','MMC','1394'){ $usb[$l]=1 } } } }
    $u=@()
    foreach($v in Get-CimInstance Win32_LogicalDisk){
      if($v.DriveType -notin 2,3 -or -not $v.Size){continue}
      $u+=@{letra=$v.DeviceID;tipo=[int]$v.DriveType;nombre=[string]$v.VolumeName;serie=[string]$v.VolumeSerialNumber;pnp=[string]$pnp[$v.DeviceID];total=[double]$v.Size;libre=[double]$v.FreeSpace;usb=[bool]($usb[$v.DeviceID] -or $v.DriveType -eq 2)}
    }
    @{unidades=@($u);mtp=@($mtp)} | ConvertTo-Json -Compress -Depth 4
  }
  Start-Sleep -Milliseconds 2000
}`;

const EXPULSAR = `
$letras=$env:SC_LETRAS -split ','
if($env:SC_FIJO){
  Add-Type -Namespace SC -Name Cfg -MemberDefinition '[DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)]public static extern int CM_Locate_DevNodeW(out uint d,string id,uint f);[DllImport("cfgmgr32.dll")]public static extern int CM_Get_Parent(out uint p,uint d,uint f);[DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)]public static extern int CM_Request_Device_EjectW(uint d,out int v,System.Text.StringBuilder n,int l,uint f);'
  $num=(Get-Partition -DriveLetter $letras[0].Substring(0,1)).DiskNumber
  $id=if($num -ne $null){ (Get-CimInstance Win32_DiskDrive -Filter "Index=$num").PNPDeviceID }
  if($id){
    $d=0;$p=0;$v=0
    if([SC.Cfg]::CM_Locate_DevNodeW([ref]$d,$id,0) -eq 0 -and [SC.Cfg]::CM_Get_Parent([ref]$p,$d,0) -eq 0){
      foreach($n in 1..3){ if([SC.Cfg]::CM_Request_Device_EjectW($p,[ref]$v,(New-Object Text.StringBuilder 260),260,0) -eq 0 -and $v -eq 0){break}; Start-Sleep -Milliseconds 700 }
    }
  }
} else {
  $s=New-Object -ComObject Shell.Application
  foreach($l in $letras){ $s.NameSpace(17).ParseName($l+[char]92).InvokeVerb('Eject') }
}
$listo=$false
foreach($n in 1..12){ Start-Sleep -Milliseconds 500; $listo=-not ($letras | Where-Object { (New-Object IO.DriveInfo $_).IsReady }); if($listo){break} }
@{listo=$listo} | ConvertTo-Json -Compress`;

const existe = (p) => { try { return fs.existsSync(p); } catch { return false; } };
const pareceCamara = (raiz) => ['DCIM', 'PRIVATE/M4ROOT', 'PRIVATE/AVCHD', 'AVF_INFO', 'CLIPS001'].some((d) => existe(path.join(raiz, d)));

// Una cámara con dos ranuras aparece como dos discos con el mismo número de
// serie USB; solo cambia el último tramo (la ranura). Eso permite unirlas.
function claveFisica(u) {
  const ultimo = String(u.pnp || '').split('\\').pop().replace(/&\d+$/, '');
  return (ultimo || u.serie || u.letra).replace(/[^\w&.-]/g, '_');
}

function agrupar(grupos) {
  const salida = new Map();
  for (const [id, us] of grupos) {
    us.sort((a, b) => a.letra.localeCompare(b.letra));
    const camara = us.some((u) => pareceCamara(u.letra + '\\'));
    const etiqueta = us.length === 1 && !/^(untitled|sin t[ií]tulo|no name)$/i.test(us[0].nombre) ? us[0].nombre : '';
    salida.set(id, {
      clase: camara ? 'camara' : 'disco',
      nombre: etiqueta || (camara ? 'Cámara' : us[0].tipo === 2 ? 'Memoria USB' : 'Disco externo'),
      tarjetas: us.map((u, i) => ({
        id: u.letra, raiz: u.letra + '\\', letra: u.letra, extraible: u.tipo === 2,
        nombre: us.length > 1 ? `${camara ? 'Tarjeta' : 'Unidad'} ${i + 1}` : u.nombre || u.letra, total: u.total, libre: u.libre,
      })),
    });
  }
  return salida;
}

class Dispositivos extends EventEmitter {
  constructor() { super(); this.unidades = []; this.fuentes = new Map(); this.iniciales = null; }

  iniciar() {
    this.detenido = false;
    this.vigia = ejecutar(VIGIA, { linea: (d) => this.recibir(d) });
    this.vigia.fin.then(() => { if (!this.detenido) setTimeout(() => this.iniciar(), 5000); });
  }
  detener() { this.detenido = true; this.vigia?.hijo.kill(); }

  recibir({ unidades, mtp }) {
    const sistema = (process.env.SystemDrive || 'C:').toUpperCase();
    const primera = this.iniciales === null;
    // Una unidad fija que aparece con la app abierta también es externa (Thunderbolt, por ejemplo).
    if (primera) this.iniciales = new Set(unidades.filter((u) => !u.usb).map((u) => u.letra));
    for (const l of this.iniciales) if (!unidades.some((u) => u.letra === l)) this.iniciales.delete(l);
    this.unidades = unidades;
    const grupos = new Map();
    for (const u of unidades) {
      if (u.letra.toUpperCase() === sistema || this.iniciales.has(u.letra)) continue;
      const id = 'disp-' + claveFisica(u);
      if (!grupos.has(id)) grupos.set(id, []);
      grupos.get(id).push(u);
    }
    const nuevas = agrupar(grupos);
    for (const m of mtp) {
      const serie = Buffer.from(m.ruta).toString('base64url').slice(-40);
      nuevas.set('mtp-' + serie, { clase: 'mtp', raiz: m.ruta, nombre: m.nombre, tarjetas: [] });
    }
    const conectadas = [];
    for (const [id, f] of nuevas) { f.id = id; 
      const antes = this.fuentes.get(id);
      // La segunda tarjeta puede aparecer unos segundos después que la primera.
      if (!antes || f.tarjetas.some((t) => !antes.tarjetas.some((x) => x.id === t.id))) conectadas.push(f);
    }
    this.fuentes = nuevas;
    this.emit('cambio');
    for (const f of conectadas) this.emit('conectado', f, primera);
  }

  // Las tarjetas se expulsan una a una (como en el Explorador); un disco USB se
  // desconecta completo. Windows se niega si algún programa lo está usando.
  async expulsar(f) {
    if (!f.tarjetas.length) return { ok: true, manual: true };
    let r;
    await ejecutar(EXPULSAR, {
      env: { SC_LETRAS: f.tarjetas.map((t) => t.letra).join(','), SC_FIJO: f.tarjetas[0].extraible ? '' : '1' }, linea: (d) => { r = d; },
    }).fin;
    return { ok: !!r?.listo };
  }
}
module.exports = { Dispositivos, pareceCamara, claveFisica, agrupar };
