[CmdletBinding()]
param(
    [ValidateRange(1, 65535)][int]$AppPort = 49451,
    [ValidateRange(1, 65535)][int]$DashboardPort = 49452,
    [switch]$Setup
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$artifacts = Join-Path $root '.artifacts'
$source = Join-Path $artifacts 'pilot-chhoto'
$revision = 'e06a46f79499d3e7d3b5f4304b5a1ce28725faa5'
$target = Join-Path $source 'target'
$binary = Join-Path $target 'debug/chhoto-url.exe'
$origin = "http://127.0.0.1:$AppPort"
$run = Join-Path $artifacts ('chhoto-pilot-' + [guid]::NewGuid().ToString('N'))
$previous = @{}
$child = $null

function Set-PilotEnvironment([string]$Name, [string]$Value) {
    if (!$previous.ContainsKey($Name)) { $previous[$Name] = [Environment]::GetEnvironmentVariable($Name, 'Process') }
    [Environment]::SetEnvironmentVariable($Name, $Value, 'Process')
}

try {
    if ($AppPort -eq $DashboardPort) { throw 'Use different ports for Chhoto URL and UserX.' }
    foreach ($port in @($AppPort, $DashboardPort)) {
        $listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, $port)
        try { $listener.ExclusiveAddressUse = $true; $listener.Start() }
        catch { throw "Loopback port $port is busy. Use -AppPort or -DashboardPort to select a free port." }
        finally { $listener.Stop() }
    }

    [void](New-Item -ItemType Directory -Path $run -Force)
    if (!(Test-Path -LiteralPath $source)) {
        & git clone --depth 1 --branch 7.11.13 https://github.com/SinTan1729/chhoto-url.git $source
        if ($LASTEXITCODE -ne 0) { throw 'Cloning the pinned Chhoto URL release failed.' }
    }
    $actual = & git -C $source rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $actual -ne $revision) { throw "Expected Chhoto URL $revision in $source." }
    if (!(Test-Path -LiteralPath $binary)) {
        $cargo = Get-Command cargo.exe -ErrorAction SilentlyContinue
        if (!$cargo) { throw 'Install Rust 1.100 or later with the Windows MSVC toolchain and Visual C++ Build Tools, then reopen PowerShell.' }
        Set-PilotEnvironment 'CARGO_TARGET_DIR' $target
        Push-Location -LiteralPath $source
        try { & $cargo.Source build --locked } finally { Pop-Location }
        if ($LASTEXITCODE -ne 0) { throw 'The Chhoto URL build failed. Check Rust, the MSVC linker and dependency download access.' }
    }

    $password = [guid]::NewGuid().ToString('N') + '!Aa7'
    Set-PilotEnvironment 'CHHOTO_PASSWORD' $password
    Set-PilotEnvironment 'CHHOTO_LISTEN_ADDRESS' '127.0.0.1'
    Set-PilotEnvironment 'CHHOTO_LISTEN_PORT' ([string]$AppPort)
    Set-PilotEnvironment 'CHHOTO_HEALTH_PORT' '0'
    Set-PilotEnvironment 'CHHOTO_SITE_URL' $origin
    Set-PilotEnvironment 'CHHOTO_PUBLIC_MODE' 'Enable'
    Set-PilotEnvironment 'CHHOTO_DB_URL' (Join-Path $run 'links.sqlite')
    $log = Join-Path $run 'chhoto-error.log'
    $child = Start-Process -FilePath $binary -WorkingDirectory $source -WindowStyle Hidden -PassThru `
        -RedirectStandardOutput (Join-Path $run 'chhoto.log') -RedirectStandardError $log
    [Environment]::SetEnvironmentVariable('CHHOTO_PASSWORD', $null, 'Process')

    $ready = $false
    $deadline = [DateTime]::UtcNow.AddSeconds(20)
    while (!$ready -and !$child.HasExited -and [DateTime]::UtcNow -lt $deadline) {
        try { $ready = (Invoke-WebRequest -UseBasicParsing "$origin/api/whoami" -TimeoutSec 1).StatusCode -eq 200 }
        catch { Start-Sleep -Milliseconds 250 }
    }
    if (!$ready) { throw "Chhoto URL did not start. See $log." }

    # Chhoto's plain-text login expires after 15 minutes. Remember the observer
    # for the lifetime of this disposable server so manual review can take longer.
    $login = Invoke-WebRequest -UseBasicParsing "$origin/api/login" -Method Post -ContentType 'application/json' `
        -Body (@{ password = $password; remember = $true } | ConvertTo-Json -Compress) `
        -SessionVariable observerSession -TimeoutSec 5
    $cookie = $observerSession.Cookies.GetCookies([Uri]$origin)['chhoto-url-auth']
    if ($login.StatusCode -ne 200 -or !$cookie) { throw 'Could not open the private synthetic observer session.' }
    $read = Invoke-WebRequest -UseBasicParsing "$origin/api/all" -WebSession $observerSession `
        -Headers @{ Accept = 'application/json' } -TimeoutSec 5
    if ($read.StatusCode -ne 200) { throw 'The private synthetic list read is unavailable.' }
    Set-PilotEnvironment 'USERX_DISCOVERY_CHHOTO_OBSERVER' (@{
        origin = $origin; name = $cookie.Name; value = $cookie.Value
    } | ConvertTo-Json -Compress)

    Write-Host "Chhoto URL is ready at $origin. Onboard its public page and use the separate observer credentials from the guide."
    Write-Host 'Connect Codex in a separate PowerShell using the command printed by UserX.'
    & (Join-Path $root 'Start-UserX.ps1') -NoFixture -DashboardOnly -NoBrowser -Port $DashboardPort `
        -Workspace (Join-Path $run 'workspace.json') -Setup:$Setup
} finally {
    if ($child -and !$child.HasExited) { Stop-Process -InputObject $child -ErrorAction SilentlyContinue }
    foreach ($name in $previous.Keys) { [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process') }
}
