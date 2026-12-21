# Solo supervisa el proceso de esta consola y los descendientes creados desde aqui.
# Job anonimo, sin terminacion automatica ni operaciones sobre PID externos.
param([switch]$SoloProcesos, [switch]$Lectura)
$ErrorActionPreference = 'Stop'
$codigo = 1
$nodo = $null
$iniciado = $false
$grupo = $false

function Esperar-Descendientes {
    param([long[]]$Permitidos)
    $reloj = [Diagnostics.Stopwatch]::StartNew()
    do {
        $pendientes = @([GrupoLectura]::Activos() | Where-Object { $_ -notin $Permitidos })
        if ($pendientes.Count -eq 0) { return $true }
        Start-Sleep -Milliseconds 100
    } while ($reloj.ElapsedMilliseconds -lt 8000)
    return $false
}

try {
    if ($SoloProcesos.IsPresent -eq $Lectura.IsPresent -or $args.Count -ne 0 -or
        (Test-Path Env:NODE_OPTIONS) -or (Test-Path Env:NODE_DEBUG)) {
        throw 'Entorno no permitido'
    }
    Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;

public static class GrupoLectura {
    static IntPtr grupo;
    [DllImport("kernel32.dll", CharSet=CharSet.Unicode)]
    static extern IntPtr CreateJobObject(IntPtr atributos, string nombre);
    [DllImport("kernel32.dll")]
    static extern IntPtr GetCurrentProcess();
    [DllImport("kernel32.dll")]
    static extern bool AssignProcessToJobObject(IntPtr job, IntPtr proceso);
    [DllImport("kernel32.dll")]
    static extern bool QueryInformationJobObject(IntPtr job, int clase, IntPtr datos,
        int longitud, out int usados);
    [DllImport("kernel32.dll")]
    static extern bool CloseHandle(IntPtr handle);

    public static void Iniciar() {
        grupo = CreateJobObject(IntPtr.Zero, null);
        if (grupo == IntPtr.Zero || !AssignProcessToJobObject(grupo, GetCurrentProcess()))
            throw new InvalidOperationException();
    }

    public static long[] Activos() {
        // JobObjectBasicProcessIdList. Rechazar listas parciales.
        int longitud = 8 + 1024 * IntPtr.Size;
        IntPtr datos = Marshal.AllocHGlobal(longitud);
        try {
            int usados;
            if (!QueryInformationJobObject(grupo, 3, datos, longitud, out usados))
                throw new InvalidOperationException();
            int cantidad = Marshal.ReadInt32(datos, 4);
            if (cantidad < 1 || cantidad > 1024 || cantidad != Marshal.ReadInt32(datos))
                throw new InvalidOperationException();
            long[] ids = new long[cantidad];
            for (int i = 0; i < cantidad; i++)
                ids[i] = Marshal.ReadIntPtr(datos, 8 + i * IntPtr.Size).ToInt64();
            return ids;
        } finally { Marshal.FreeHGlobal(datos); }
    }

    public static void Cerrar() { CloseHandle(grupo); }
}
'@
    [GrupoLectura]::Iniciar()
    $grupo = $true
    $nodo = [Diagnostics.Process]::new()
    $inicio = $nodo.StartInfo
    $inicio.FileName = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $inicio.WorkingDirectory = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
    if ($SoloProcesos) {
        $inicio.EnvironmentVariables.Clear()
        $inicio.EnvironmentVariables['SystemRoot'] = $env:SystemRoot
        $inicio.Arguments = 'tests/verificacion-e2e/procesos.cjs'
    } else {
        $inicio.Arguments = '--import tsx tests/verificacion-e2e/lectura.ts --solo-lectura'
    }
    $inicio.UseShellExecute = $false
    $inicio.CreateNoWindow = $true
    $inicio.RedirectStandardInput = $true
    $inicio.RedirectStandardOutput = $true
    $inicio.RedirectStandardError = $true
    $iniciado = $nodo.Start()
    if (!$iniciado) { throw 'Inicio fallido' }
    # Drenar sin imprimir ni guardar diagnosticos de dependencias.
    $descarte = $nodo.StandardError.BaseStream.CopyToAsync([IO.Stream]::Null)
    $base = $null
    $drenado = $false
    $terminado = $false
    while (!$terminado) {
        $mensaje = $nodo.StandardOutput.ReadLineAsync()
        if (!$mensaje.Wait(60000) -or $null -eq $mensaje.Result) { throw 'Sin respuesta' }
        $linea = $mensaje.Result
        switch -Regex -CaseSensitive ($linea) {
            '^BASE$' {
                if ($null -ne $base) { throw 'Base repetida' }
                $base = [GrupoLectura]::Activos()
                if ($PID -notin $base -or $nodo.Id -notin $base) { throw 'Sin supervision' }
                $nodo.StandardInput.WriteLine('OK')
            }
            '^TITULAR$' { Write-Output 'OK CA-3/5 identidad, privilegios y bloqueo propio' }
            '^RECHAZO ([0-9]+)$' { Write-Output "OK CA-5 segundo participante rechazado en $($Matches[1]) ms" }
            '^IPC$' { Write-Output 'OK CA-4 escucha propia confirmada por IPC en 127.0.0.1:45001' }
            '^YO$' { Write-Output 'OK CA-4/9 consulta yo anonima sin token' }
            '^DRENAJE$' {
                if (!$base -or $drenado) { throw 'Secuencia invalida' }
                if ($SoloProcesos) {
                    $restantes = @([GrupoLectura]::Activos() | Where-Object { $_ -notin $base })
                    if ($restantes.Count -lt 1) { throw 'No se observo al descendiente' }
                    Write-Output 'OK CA-6 descendiente detectado tras salida con error del padre'
                }
                $drenado = Esperar-Descendientes -Permitidos $base
                if ($drenado) { $nodo.StandardInput.WriteLine('OK') }
                else { $nodo.StandardInput.WriteLine('ERROR') }
            }
            '^CIERRE$' { Write-Output 'OK CA-6 servidor cerrado, sin clientes adicionales, bloqueo conservado' }
            '^READQUISICION$' { Write-Output 'OK CA-5 liberacion y readquisicion con la primera sesion abierta' }
            '^FIN$' {
                if (!$drenado) { throw 'Cierre no confirmado' }
                $terminado = $true
                $codigo = 0
            }
            '^FALLO (configuracion|supervisor|identidad|bloqueo|exclusion|arranque|sonda|cierre-servidor|descendientes|liberacion|readquisicion|desconexion)$' {
                Write-Output "FALLO en $($Matches[1])"
                $terminado = $true
            }
            default { throw 'Mensaje inesperado' }
        }
    }
} catch {
    Write-Output ('FALLO de supervision o inicio en linea ' + $_.InvocationInfo.ScriptLineNumber)
    $codigo = 1
} finally {
    if ($iniciado) {
        try {
            $nodo.StandardInput.Close()
            if (!$nodo.WaitForExit(20000) -or $nodo.ExitCode -ne 0) { $codigo = 1 }
        } catch { $codigo = 1 }
        $nodo.Dispose()
    }
    if ($grupo) {
        try {
            if (!(Esperar-Descendientes -Permitidos @($PID))) { throw 'Procesos pendientes' }
            if ($codigo -eq 0) { Write-Output 'OK CA-6 controlador y descendientes terminados' }
        } catch {
            Write-Output 'FALLO al confirmar el fin de los descendientes propios'
            $codigo = 1
        } finally { [GrupoLectura]::Cerrar() }
    }
}
exit $codigo
