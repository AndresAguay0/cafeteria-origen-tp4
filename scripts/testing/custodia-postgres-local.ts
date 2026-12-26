import { execFile } from 'node:child_process';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { promisify } from 'node:util';
import { entradaCoincide, evidenciaLocalCoincide, identificadorExplicito, type InventarioLocal, type PerfilTesting } from '../../src/testing/reserva-exclusiva';
import { observarHostLinux, registroLocalLinux, rutaCustodiaLinux } from './custodia-postgres-linux';
import { ambitoMigracionFuncional } from '../../tests/adopcion-reserva-migracion-funcional-tp4';

type PerfilLocal = Extract<PerfilTesting, { tipo: 'local' }>;
type AmbitoLocal = 'pedidos-ca19-ca20' | typeof ambitoMigracionFuncional;

export interface ConstanciaLocal {
  readonly servicio: string;
  readonly instancia: string;
  readonly base: 'origen_test';
  readonly puerto: number;
  readonly ambito: AmbitoLocal;
  readonly registro: string;
  readonly vigenteHasta: string;
  readonly esquemaPreparado: true;
  readonly accesoRestringido: true;
}

export interface ObservacionLocal {
  readonly servicio: string;
  readonly instancia: string;
  readonly pid: number;
  readonly inicio: string;
  readonly listeners: readonly { direccion: string; puerto: number }[];
  readonly custodiaPrivada: boolean;
}

export function objeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

export function leerConstanciaLocal(valor: unknown, ahora: number, ambito: AmbitoLocal = 'pedidos-ca19-ca20'): ConstanciaLocal {
  if (!objeto(valor) || Object.keys(valor).length !== 9 ||
      !identificadorExplicito(valor.servicio) || !identificadorExplicito(valor.instancia) ||
      valor.base !== 'origen_test' || valor.ambito !== ambito ||
      !identificadorExplicito(valor.registro) || !isAbsolute(valor.registro) ||
      !identificadorExplicito(valor.vigenteHasta) ||
      !/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/.test(valor.vigenteHasta) || !(Date.parse(valor.vigenteHasta) > ahora) ||
      typeof valor.puerto !== 'number' || !Number.isInteger(valor.puerto) || valor.puerto < 1 || valor.puerto > 65535 ||
      valor.esquemaPreparado !== true || valor.accesoRestringido !== true) {
    throw new Error('La constancia de custodia local está incompleta o vencida.');
  }
  return { servicio: valor.servicio, instancia: valor.instancia, base: valor.base, puerto: valor.puerto,
    ambito, registro: valor.registro, vigenteHasta: valor.vigenteHasta,
    esquemaPreparado: valor.esquemaPreparado, accesoRestringido: valor.accesoRestringido };
}

export function acreditarHostLocal(constancia: ConstanciaLocal, observacion: ObservacionLocal, ahora: number) {
  const perfil: PerfilLocal = { tipo: 'local', servicio: constancia.servicio, ambito: constancia.ambito,
    destino: { instancia: constancia.instancia, base: constancia.base },
    ruta: { host: '127.0.0.1', puerto: constancia.puerto } };
  const listeners = observacion.listeners;
  const escuchaPrivada = listeners.some(({ direccion, puerto }) => direccion === '127.0.0.1' && puerto === constancia.puerto) &&
    listeners.every(({ direccion, puerto }) => (direccion === '127.0.0.1' || direccion === '::1') && puerto === constancia.puerto);
  const inventario: InventarioLocal = {
    servicio: observacion.servicio, ambito: constancia.ambito,
    destino: { instancia: observacion.instancia, base: constancia.base }, ruta: perfil.ruta,
    accesoExternoObservable: !escuchaPrivada,
    accesoRestringidoVigente: observacion.custodiaPrivada === true && constancia.accesoRestringido && Date.parse(constancia.vigenteHasta) > ahora,
    esquemaPreparado: constancia.esquemaPreparado,
  };
  if (!entradaCoincide(perfil, perfil.ruta) || !evidenciaLocalCoincide(perfil, inventario) ||
      !Number.isSafeInteger(observacion.pid) || observacion.pid <= 0 || !identificadorExplicito(observacion.inicio)) {
    throw new Error('La evidencia del host contradice la custodia local.');
  }
  return { perfil, inventario };
}

const observarHost = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
function Privado([string]$ruta) {
    $raiz = [IO.Path]::GetPathRoot($ruta)
    if ($raiz -notmatch '^[a-zA-Z]:\\$') { return $false }
    $disco = @(Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DeviceID -eq $raiz.Substring(0, 2) })
    if ($disco.Count -ne 1 -or $disco[0].DriveType -ne 3) { return $false }
    $acl = Get-Acl -LiteralPath $ruta
    if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $sid) { return $false }
    foreach ($regla in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
        if ($regla.AccessControlType -eq 'Allow' -and $regla.IdentityReference.Value -notin @($sid, 'S-1-5-18', 'S-1-5-32-544')) {
            return $false
        }
    }
    return $true
}
$servicio = @(Get-CimInstance Win32_Service | Where-Object { $_.Name -ceq $env:ORIGEN_OBSERVAR_SERVICIO })
if ($servicio.Count -ne 1 -or $servicio[0].State -ne 'Running' -or $servicio[0].ProcessId -le 0) { throw 'Servicio local no acreditado' }
if ($servicio[0].PathName -notmatch '(?:^|\s)-D\s+(?:"([^"]+)"|([^\s]+))') { throw 'Instancia no identificada' }
$datos = if ($Matches[1]) { $Matches[1] } else { $Matches[2] }
$instancia = (Get-Item -LiteralPath $datos).FullName.ToLowerInvariant()
$arbol = @([int]$servicio[0].ProcessId)
$procesos = @(Get-CimInstance Win32_Process)
$raiz = @($procesos | Where-Object { $_.ProcessId -eq $arbol[0] })
if ($raiz.Count -ne 1 -or !$raiz[0].CreationDate) { throw 'Inicio del servicio no acreditado' }
for ($i = 0; $i -lt $arbol.Count; $i++) {
    $arbol += @($procesos | Where-Object { $_.ParentProcessId -eq $arbol[$i] -and $_.ProcessId -notin $arbol } | ForEach-Object { [int]$_.ProcessId })
}
$listeners = @(Get-NetTCPConnection -State Listen | Where-Object { $_.OwningProcess -in $arbol } | ForEach-Object {
    @{ direccion = $_.LocalAddress; puerto = $_.LocalPort }
})
@{
    servicio = $servicio[0].Name; instancia = $instancia; pid = $servicio[0].ProcessId; listeners = $listeners;
    inicio = $raiz[0].CreationDate.ToUniversalTime().ToString('o');
    custodiaPrivada = ((Privado $env:ORIGEN_OBSERVAR_CONSTANCIA) -and (Privado $env:ORIGEN_OBSERVAR_REGISTRO))
} | ConvertTo-Json -Depth 4 -Compress
`;

export function powershellLocal(entorno: NodeJS.ProcessEnv) {
  if (process.platform !== 'win32' || !entorno.SystemRoot) throw new Error('No está disponible el supervisor local del host.');
  return join(entorno.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
}

async function rutaPrivada(entrada: string, directorio: boolean): Promise<string> {
  if (!isAbsolute(entrada)) throw new Error('La custodia local requiere rutas absolutas.');
  const ruta = await realpath(entrada);
  const datos = await lstat(entrada);
  const desdeCheckout = relative(await realpath(process.cwd()), ruta);
  if (ruta.toLowerCase() !== resolve(entrada).toLowerCase() ||
      (directorio ? !datos.isDirectory() : !datos.isFile()) ||
      (desdeCheckout !== '..' && !desdeCheckout.startsWith(`..${sep}`) && !isAbsolute(desdeCheckout))) {
    throw new Error('La constancia y el registro deben estar bajo custodia fuera del checkout.');
  }
  return ruta;
}

export async function abrirCustodiaLocal(entorno: NodeJS.ProcessEnv, ambito: AmbitoLocal = 'pedidos-ca19-ca20') {
  if (process.platform === 'linux') return abrirCustodiaLinux(entorno, ambito);
  const archivo = await rutaPrivada(entorno.ORIGEN_RESERVA_LOCAL ?? '', false);
  const texto = await readFile(archivo, 'utf8');
  const constancia = leerConstanciaLocal(JSON.parse(texto), Date.now(), ambito);
  const registro = await rutaPrivada(constancia.registro, true);
  if (constancia.instancia !== (await realpath(constancia.instancia)).toLowerCase()) {
    throw new Error('La instancia local requiere la ruta canónica del directorio de datos.');
  }
  const programa = powershellLocal(entorno);
  async function observar(): Promise<ObservacionLocal> {
    if (await readFile(archivo, 'utf8') !== texto) throw new Error('Cambió la constancia de custodia local.');
    const { stdout } = await promisify(execFile)(programa, ['-NoProfile', '-NonInteractive', '-Command', observarHost], {
      windowsHide: true, timeout: 8000, env: {
        SystemRoot: entorno.SystemRoot, TEMP: entorno.TEMP, TMP: entorno.TMP, USERPROFILE: entorno.USERPROFILE,
        ORIGEN_OBSERVAR_SERVICIO: constancia.servicio, ORIGEN_OBSERVAR_CONSTANCIA: archivo, ORIGEN_OBSERVAR_REGISTRO: registro,
      },
    });
    return JSON.parse(stdout) as ObservacionLocal;
  }
  const inicial = await observar();
  const acreditada = acreditarHostLocal(constancia, inicial, Date.now());
  return { ...acreditada, registro, sistema: 'win32' as const,
    vigenteAhora: () => Date.parse(constancia.vigenteHasta) > Date.now(),
    async verificar() {
      const actual = await observar();
      if (actual.pid !== inicial.pid || actual.inicio !== inicial.inicio) throw new Error('Cambió el proceso del servicio local.');
      acreditarHostLocal(constancia, actual, Date.now());
    },
  };
}

async function abrirCustodiaLinux(entorno: NodeJS.ProcessEnv, ambito: AmbitoLocal) {
  const archivo = entorno.ORIGEN_RESERVA_LOCAL ?? '';
  const identidadArchivo = await rutaCustodiaLinux(archivo, false);
  const texto = await readFile(archivo, 'utf8');
  const entrada: unknown = JSON.parse(texto);
  if (!objeto(entrada) || typeof entrada.uidParticipante !== 'number' || typeof entrada.gidParticipante !== 'number' ||
      ![entrada.uidParticipante, entrada.gidParticipante].every(id => Number.isSafeInteger(id) && id >= 1000 && id < 65534) ||
      !/^[1-9]\d{0,8}$/.test(entorno.SUDO_UID ?? '') || !/^[1-9]\d{0,8}$/.test(entorno.SUDO_GID ?? '') ||
      Number(entorno.SUDO_UID) === entrada.uidParticipante) {
    throw new Error('Falta acreditar la cuenta de ejecución local Linux.');
  }
  const { uidParticipante: uid, gidParticipante: gid, ...datos } = entrada;
  const participante = { uid, gid };
  const constancia = leerConstanciaLocal(datos, Date.now(), ambito);
  const registro = constancia.registro;
  if (registro !== registroLocalLinux) throw new Error('El destino requiere el registro canónico de custodia Linux.');
  const identidadRegistro = await rutaCustodiaLinux(registro, true);

  async function observar() {
    const [archivoActual, registroActual, contenido] = await Promise.all([
      rutaCustodiaLinux(archivo, false), rutaCustodiaLinux(registro, true), readFile(archivo, 'utf8'),
    ]);
    if (contenido !== texto || archivoActual.ino !== identidadArchivo.ino || archivoActual.dev !== identidadArchivo.dev ||
        registroActual.ino !== identidadRegistro.ino || registroActual.dev !== identidadRegistro.dev) {
      throw new Error('Cambió la custodia local Linux.');
    }
    return observarHostLinux(constancia, participante);
  }

  const inicial = await observar();
  const acreditada = acreditarHostLocal(constancia, inicial, Date.now());
  return { ...acreditada, sistema: 'linux' as const, participante, registro,
    vigenteAhora: () => Date.parse(constancia.vigenteHasta) > Date.now(),
    async verificar() {
      if (Date.parse(constancia.vigenteHasta) <= Date.now()) throw new Error('Venció la constancia local Linux.');
      const actual = await observar();
      if (actual.pid !== inicial.pid || actual.inicio !== inicial.inicio) throw new Error('Cambió PostgreSQL local Linux.');
      acreditarHostLocal(constancia, actual, Date.now());
    },
  };
}
