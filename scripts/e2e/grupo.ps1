# Compartido por el supervisor de lectura y el controlador E2E.
# El Job no tiene limites de terminacion. Solo observa procesos.
param([int]$Controlador = 0)
$ErrorActionPreference = 'Stop'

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

    public static void Iniciar() { Iniciar(GetCurrentProcess()); }
    public static void Iniciar(IntPtr proceso) {
        grupo = CreateJobObject(IntPtr.Zero, null);
        if (grupo == IntPtr.Zero || !AssignProcessToJobObject(grupo, proceso))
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

# Al importar el archivo desde la prueba de lectura solo se definen las funciones.
if ($Controlador -ne 0) {
    $codigo = 1
    try {
        $padre = [Diagnostics.Process]::GetProcessById($Controlador)
        if ($padre.HasExited -or $padre.StartTime -gt [Diagnostics.Process]::GetCurrentProcess().StartTime) {
            throw 'Controlador no valido'
        }
        [GrupoLectura]::Iniciar($padre.Handle)
        if ($Controlador -notin [GrupoLectura]::Activos()) { throw 'Controlador fuera del grupo' }
        [Console]::WriteLine('LISTO')
        if ([Console]::ReadLine() -eq 'CERRAR') {
            # El plazo de observacion no equivale al fin del arbol. Mantener
            # el mismo Job hasta confirmar, sin perder descendientes previos.
            while (!$padre.HasExited) {
                if (Esperar-Descendientes -Permitidos @($Controlador)) {
                    [Console]::WriteLine('CONFIRMADO')
                    $codigo = 0
                    break
                }
            }
        }
    } catch { $codigo = 1 }
    finally { [GrupoLectura]::Cerrar() }
    exit $codigo
}
