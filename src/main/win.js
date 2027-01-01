const { ejecutar } = require('./ps');

// Un solo proceso vigila las unidades. Espera los avisos de Windows en vez de
// preguntar a cada rato, y solo lee los detalles cuando algo cambió.
const VIGIA = `
$padre=[int]$env:SC_PADRE; $antes=''; $shell=New-Object -ComObject Shell.Application; $rapido=0; $vuelta=0; $mtp=@()
$q=New-Object System.Management.ManagementEventWatcher 'SELECT * FROM Win32_DeviceChangeEvent'; $q.Options.Timeout=[TimeSpan]::FromSeconds(6)
while(Get-Process -Id $padre){
  $firma=@()
  foreach($d in [IO.DriveInfo]::GetDrives()){
    if($d.DriveType -eq 'Removable'){ $firma+="$($d.Name)$($d.IsReady)" } elseif($d.DriveType -eq 'Fixed'){ $firma+=$d.Name }
  }
  if($vuelta%5 -eq 0 -or $rapido%4 -eq 1){
    $mtp=@()
    foreach($i in $shell.NameSpace(17).Items()){
      if(-not $i.IsFileSystem -and $i.IsFolder -and $i.Path -match 'usb#|wpdbusenum|swd#'){ $mtp+=@{ruta=$i.Path;nombre=$i.Name} }
    }
  }
  $f=(@($firma)+@($mtp | ForEach-Object { $_.ruta })) -join '|'
  if($f -ne $antes){
    $antes=$f; $usb=@{}; $pnp=@{}; $discos=@{}; $e='root/Microsoft/Windows/Storage'
    foreach($k in Get-CimInstance -Namespace $e -ClassName MSFT_Disk){ $discos[[int]$k.Number]=$k }
    foreach($p in Get-CimInstance -Namespace $e -ClassName MSFT_Partition){
      if([int]$p.DriveLetter){
        $l="$($p.DriveLetter):"; $k=$discos[[int]$p.DiskNumber]; $c=([string]$k.Path -replace '^[^a-z]+','').Split('#')
        if($c.Length -ge 3){ $pnp[$l]=($c[0..2] -join [char]92).ToUpper() }
        if([int]$k.BusType -in 4,7,12,13){ $usb[$l]=1 }
      }
    }
    $u=@()
    foreach($v in Get-CimInstance Win32_LogicalDisk){
      if($v.DriveType -notin 2,3 -or -not $v.Size){continue}
      $u+=@{letra=$v.DeviceID;raiz=$v.DeviceID+[char]92;tipo=[int]$v.DriveType;nombre=[string]$v.VolumeName;serie=[string]$v.VolumeSerialNumber;pnp=[string]$pnp[$v.DeviceID];total=[double]$v.Size;libre=[double]$v.FreeSpace;usb=[bool]($usb[$v.DeviceID] -or $v.DriveType -eq 2)}
    }
    @{unidades=@($u);mtp=@($mtp)} | ConvertTo-Json -Compress -Depth 4
  }
  if($rapido -gt 0){ $rapido--; Start-Sleep -Milliseconds 500; continue }
  $vuelta++; $r=[Diagnostics.Stopwatch]::StartNew()
  try{ $null=$q.WaitForNextEvent(); $rapido=16 }catch{ if($r.ElapsedMilliseconds -lt 1000){ Start-Sleep 2 } }
}`;

// Una cámara o un disco USB se sueltan completos, con todas sus tarjetas a la vez: se sube
// desde el disco hasta el aparato USB que lo contiene. Un lector de tarjetas no, porque
// dejaría de funcionar hasta volver a conectarlo: de él solo se expulsa la tarjeta.
const MARCAS = '054C|04A9|04B0|04CB|04DA|07B4|33A2|1A98|25FB|05CA|1003|2672|2CA3|2E1A';
const EXPULSAR = `
$letras=$env:SC_LETRAS -split ','; $ocupado=$false; $p=0
Add-Type -Namespace SC -Name Cfg -MemberDefinition '[DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)]public static extern int CM_Locate_DevNodeW(out uint d,string id,uint f);[DllImport("cfgmgr32.dll")]public static extern int CM_Get_Parent(out uint p,uint d,uint f);[DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)]public static extern int CM_Get_Device_IDW(uint d,System.Text.StringBuilder n,int l,uint f);[DllImport("cfgmgr32.dll",CharSet=CharSet.Unicode)]public static extern int CM_Request_Device_EjectW(uint d,out int v,System.Text.StringBuilder n,int l,uint f);[DllImport("kernel32.dll",CharSet=CharSet.Unicode)]public static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string n,uint a,uint s,IntPtr p,uint c,uint f,IntPtr t);[DllImport("kernel32.dll")]public static extern bool DeviceIoControl(Microsoft.Win32.SafeHandles.SafeFileHandle h,uint c,byte[] i,int n,byte[] o,int m,out int r,IntPtr v);'
$d=0
if($env:SC_PNP -and [SC.Cfg]::CM_Locate_DevNodeW([ref]$d,$env:SC_PNP,0) -eq 0){
  $n=$d; $directo=0
  foreach($i in 1..4){
    $q=0; if([SC.Cfg]::CM_Get_Parent([ref]$q,$n,0) -ne 0){break}; $n=$q; if($i -eq 1){ $directo=$q }
    $b=New-Object Text.StringBuilder 260; $null=[SC.Cfg]::CM_Get_Device_IDW($n,$b,260,0); $id=$b.ToString()
    if($id -match '^USB.VID_([0-9A-F]{4})' -and $id -notmatch '&MI_'){ if($env:SC_FIJO -or $env:SC_ENTERA -and $Matches[1] -match '^(${MARCAS})$'){ $p=$n }; break }
  }
  if($p -eq 0 -and $env:SC_FIJO){ $p=$directo }
}
if($p -ne 0){
  $ocupado=$true
  foreach($i in 1..3){ $v=0; if([SC.Cfg]::CM_Request_Device_EjectW($p,[ref]$v,(New-Object Text.StringBuilder 260),260,0) -eq 0 -and $v -eq 0){ $ocupado=$false; break }; if($i -lt 3){ Start-Sleep -Milliseconds 700 } }
} elseif($env:SC_LECTOR -and -not $env:SC_FIJO){
  # Cada tarjeta se bloquea antes de sacarla: falla si algo la está usando, y entonces no sale ninguna.
  $b=[char]92; $hs=@(); $r=0
  foreach($l in $letras){
    $h=[SC.Cfg]::CreateFileW("$b$b.$b$l",[uint32]3221225472,3,[IntPtr]::Zero,3,0,[IntPtr]::Zero); $hs+=$h; $mio=$false
    foreach($i in 1..6){ $mio=-not $h.IsInvalid -and [SC.Cfg]::DeviceIoControl($h,0x90018,$null,0,$null,0,[ref]$r,[IntPtr]::Zero); if($mio){break}; Start-Sleep -Milliseconds 250 }
    if(-not $mio){ $ocupado=$true; break }
  }
  if(-not $ocupado){ foreach($h in $hs){ $null=[SC.Cfg]::DeviceIoControl($h,0x90020,$null,0,$null,0,[ref]$r,[IntPtr]::Zero); $null=[SC.Cfg]::DeviceIoControl($h,0x2D4804,[byte[]]@(0),1,$null,0,[ref]$r,[IntPtr]::Zero); $null=[SC.Cfg]::DeviceIoControl($h,0x2D4808,$null,0,$null,0,[ref]$r,[IntPtr]::Zero) } }
  $hs | ForEach-Object { $_.Close() }
} elseif(-not $env:SC_FIJO){
  $s=New-Object -ComObject Shell.Application
  foreach($l in $letras){ $s.NameSpace(17).ParseName($l+[char]92).InvokeVerb('Eject') }
}
$listo=$false
if(-not $ocupado){ foreach($i in 1..24){ $listo=-not ($letras | Where-Object { (New-Object IO.DriveInfo $_).IsReady }); if($listo){break}; Start-Sleep -Milliseconds 250 } }
@{listo=$listo} | ConvertTo-Json -Compress`;

// Lee sin la memoria intermedia de Windows, para medir el cable y no la RAM.
const VELOCIDAD = `
$b=New-Object byte[] (4MB); $n=0; $r=[Diagnostics.Stopwatch]::StartNew()
$s=[IO.FileStream]::new($env:SC_ARCHIVO,[IO.FileMode]::Open,[IO.FileAccess]::Read,[IO.FileShare]::ReadWrite,4096,[IO.FileOptions]0x20000000)
try{ while($r.ElapsedMilliseconds -lt 2500 -and ($k=$s.Read($b,0,$b.Length)) -gt 0){ $n+=$k } }finally{ $s.Close() }
@{bytes=$n;ms=$r.Elapsed.TotalMilliseconds} | ConvertTo-Json -Compress`;

async function uno(guion, env) { let r; await ejecutar(guion, { env, linea: (d) => { r = d; } }).fin; return r; }

function vigilar(recibir) {
  let detenido = false, pronto = false, proceso;
  const iniciar = () => {
    proceso = ejecutar(VIGIA, { linea: recibir });
    proceso.fin.then(() => { if (!detenido) setTimeout(() => { if (!detenido) iniciar(); }, pronto ? 0 : 5000); pronto = false; });
  };
  iniciar();
  // Sacar una tarjeta no siempre avisa a Windows: así se vuelve a mirar enseguida.
  return Object.assign(() => { detenido = true; proceso.hijo.kill(); }, { mirar() { pronto = true; proceso.hijo.kill(); } });
}
module.exports = {
  vigilar,
  // Windows se niega si algún programa está usando alguna de sus unidades.
  expulsar: async (letras, { extraible, pnp, entera, lector, completo } = {}) => !!(await uno(EXPULSAR, { SC_LETRAS: letras.join(','), SC_FIJO: extraible && !completo ? '' : '1', SC_LECTOR: lector ? '1' : '', SC_PNP: pnp || '', SC_ENTERA: entera ? '1' : '' }))?.listo,
  velocidad: (archivo) => uno(VELOCIDAD, { SC_ARCHIVO: archivo }),
};
