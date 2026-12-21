# Solo supervisa el proceso de esta consola y los descendientes creados desde aqui.
# Job anonimo, sin terminacion automatica ni operaciones sobre PID externos.
param([switch]$SoloProcesos, [switch]$Lectura)
$ErrorActionPreference = 'Stop'
$codigo = 1
$nodo = $null
$iniciado = $false
$grupo = $false


try {
    if ($SoloProcesos.IsPresent -eq $Lectura.IsPresent -or $args.Count -ne 0 -or
        (Test-Path Env:NODE_OPTIONS) -or (Test-Path Env:NODE_DEBUG)) {
        throw 'Entorno no permitido'
    }
    . (Join-Path $PSScriptRoot '../../scripts/e2e/grupo.ps1')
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
