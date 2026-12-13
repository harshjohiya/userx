[CmdletBinding(DefaultParameterSetName = 'Start')]
param(
    [ValidateRange(1, 65535)][int]$Port = 4179,
    [Parameter(ParameterSetName = 'Start')][ValidateRange(1, 65535)][int]$FixturePort = 4178,
    [Parameter(ParameterSetName = 'Start')][string]$Workspace = '.artifacts/userx-workspace/workspace.json',
    [Parameter(ParameterSetName = 'Start')][string]$ProjectRegistry = 'examples/local-projects/with-baseline-tasks.mjs',
    [Parameter(ParameterSetName = 'Start')][ValidatePattern('^[a-z][a-z0-9-]{0,63}(,[a-z][a-z0-9-]{0,63})*$')][string]$Projects = 'baseline-tasks,adaptive-tasks',
    [Parameter(ParameterSetName = 'Start')][switch]$Setup,
    [Parameter(ParameterSetName = 'Start')][switch]$Check,
    [Parameter(ParameterSetName = 'Start')][switch]$DashboardOnly,
    [Parameter(ParameterSetName = 'Start')][switch]$NoFixture,
    [Parameter(ParameterSetName = 'Start')][switch]$NoBrowser,
    [Parameter(ParameterSetName = 'Connect', Mandatory)][switch]$Connect
)

Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

function Find-Codex {
    $native = Get-Command codex.exe -ErrorAction SilentlyContinue
    if ($native) { return $native.Source }
    $shim = Get-Command codex.cmd -ErrorAction SilentlyContinue
    if ($shim) {
        $package = Join-Path (Split-Path -Parent $shim.Source) 'node_modules/@openai/codex'
        if (Test-Path -LiteralPath $package) {
            $native = Get-ChildItem -LiteralPath $package -Filter codex.exe -File -Recurse | Select-Object -First 1
            if ($native) { return $native.FullName }
        }
    }
    throw 'Codex CLI is required to connect. Install it and sign in with codex login.'
}

function Assert-PortFree([int]$Number) {
    $listener = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $Number
    try {
        $listener.ExclusiveAddressUse = $true
        $listener.Start()
    } catch { throw "Port $Number cannot be opened on 127.0.0.1. Choose an available port." }
    finally { $listener.Stop() }
}

function Wait-LocalService($Child, [string]$Url, [string]$Log) {
    $deadline = [DateTime]::UtcNow.AddSeconds(20)
    while ([DateTime]::UtcNow -lt $deadline) {
        if ($Child.HasExited) {
            $tail = Get-Content -LiteralPath $Log -Tail 8
            throw "UserX child process exited during startup. $($tail -join ' ')"
        }
        try {
            $response = Invoke-WebRequest -UseBasicParsing -Uri $Url -TimeoutSec 1
            if ($response.StatusCode -eq 200) { return }
        } catch { Start-Sleep -Milliseconds 250 }
    }
    throw "Timed out waiting for $Url. See $Log."
}

function Invoke-ConnectedCodex([string]$CodexPath) {
    & $node 'scripts/connect-userx-codex.mjs' $CodexPath (Join-Path $PSScriptRoot 'packages/mcp-server/server.ts')
    if ($LASTEXITCODE -ne 0) { Write-Warning 'Codex exited with an error. Check codex login status and the MCP status in Codex.' }
}

Push-Location -LiteralPath $PSScriptRoot
$previousEnvironment = @{}
$children = @()
$descriptor = $null
$record = $null
try {
    $nodeCommand = Get-Command node.exe -ErrorAction SilentlyContinue
    if (!$nodeCommand) { throw 'Install Node.js 24.12 or later, then reopen PowerShell and rerun UserX setup.' }
    $node = $nodeCommand.Source
    $nodeVersion = [version]((& $node -p 'process.versions.node').Trim())
    if ($nodeVersion -lt [version]'24.12.0') { throw 'Install Node.js 24.12 or later.' }
    if (!$DashboardOnly -and !$Check) { $codex = Find-Codex }
    foreach ($name in @('BASELINE_PORT', 'USERX_PORT', 'USERX_WORKSPACE', 'USERX_PROJECT_REGISTRY', 'USERX_EXTERNAL_PROJECTS', 'USERX_EXTERNAL_TOKEN', 'USERX_PILOT_START')) {
        $previousEnvironment[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
    }
    $env:USERX_PORT = [string]$Port
    $url = "http://127.0.0.1:$Port"
    $descriptor = Join-Path $PSScriptRoot ".artifacts/userx-connection-$Port.json"
    if ($Connect) {
        if (!(Test-Path -LiteralPath $descriptor)) { throw "Start UserX first with .\Start-UserX.ps1 -Port $Port." }
        $connection = Get-Content -LiteralPath $descriptor -Raw | ConvertFrom-Json
        $owner = Get-Process -Id $connection.pid -ErrorAction SilentlyContinue
        if (!$owner -or $owner.StartTime.ToUniversalTime().Ticks.ToString() -ne $connection.started) {
            throw 'This UserX session has ended. Start UserX again.'
        }
        $secret = ConvertTo-SecureString $connection.credential
        $env:USERX_EXTERNAL_TOKEN = [Net.NetworkCredential]::new('', $secret).Password
        Invoke-ConnectedCodex $codex
        return
    }

    $npmCommand = Get-Command npm.cmd -ErrorAction SilentlyContinue
    if (!$npmCommand) { throw 'The Node.js installation needs npm. Reinstall Node.js with npm enabled, then reopen PowerShell.' }
    $npm = $npmCommand.Source
    Write-Host "Node.js $nodeVersion and npm are available."
    if ($Setup) {
        if (!$Check) {
            Assert-PortFree $Port
            if (!$NoFixture) {
                if ($Port -eq $FixturePort) { throw 'Choose different ports for UserX and its fixture.' }
                Assert-PortFree $FixturePort
            }
        }
        Write-Host 'Installing locked dependencies and Chromium.'
        & $npm ci --ignore-scripts
        if ($LASTEXITCODE -ne 0) { throw 'Installing UserX dependencies failed. Check npm network access and rerun -Setup.' }
        & $npm --prefix apps/local-dashboard ci --ignore-scripts
        if ($LASTEXITCODE -ne 0) { throw 'Installing dashboard dependencies failed. Check npm network access and rerun -Setup.' }
        & $node node_modules/@playwright/test/cli.js install chromium
        if ($LASTEXITCODE -ne 0) { throw 'Chromium installation failed. Check access to the Playwright download and rerun -Setup.' }
    }
    if (!(Test-Path 'node_modules/@modelcontextprotocol/sdk/package.json') -or
        !(Test-Path 'node_modules/@playwright/test/cli.js') -or !(Test-Path 'apps/local-dashboard/node_modules/vite/package.json')) {
        throw 'Run .\Start-UserX.ps1 -Setup -DashboardOnly to install the locked dependencies.'
    }
    @"
import { chromium } from '@playwright/test';
const browser = await chromium.launch({ timeout: 20000 });
await browser.close();
"@ | & $node --input-type=module -
    if ($LASTEXITCODE -ne 0) { throw 'Chromium could not start. Run .\Start-UserX.ps1 -Setup -Check -DashboardOnly to reinstall and check it.' }
    Write-Host 'UserX dependencies and Chromium are available.'
    if ($Check) {
        try { [void](Find-Codex); Write-Host 'Codex CLI is available. Use codex login status to verify sign-in.' }
        catch { Write-Host 'Codex is optional for manual testing. Install and sign in to use agent exploration.' }
        return
    }
    $env:USERX_PILOT_START = '1'
    Assert-PortFree $Port
    if (!$NoFixture) {
        if ($Port -eq $FixturePort) { throw 'Choose different ports for UserX and its fixture.' }
        Assert-PortFree $FixturePort
    }
    $env:BASELINE_PORT = [string]$FixturePort
    $env:USERX_PROJECT_REGISTRY = (Resolve-Path -LiteralPath $ProjectRegistry).Path
    $env:USERX_WORKSPACE = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Workspace)
    $env:USERX_EXTERNAL_PROJECTS = $Projects
    $env:USERX_EXTERNAL_TOKEN = $null
    & $npm --prefix apps/local-dashboard run build
    if ($LASTEXITCODE -ne 0) { throw 'The dashboard build failed.' }

    $logDir = Join-Path $PSScriptRoot ".artifacts/userx-launcher/$([guid]::NewGuid())"
    [void](New-Item -ItemType Directory -Path $logDir -Force)
    if (!$NoFixture) {
        $fixtureLog = Join-Path $logDir 'fixture-error.log'
        $fixture = Start-Process -FilePath $node -ArgumentList 'examples/baseline-saas/server.ts' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardError $fixtureLog -RedirectStandardOutput (Join-Path $logDir 'fixture.log')
        $children += $fixture
        Wait-LocalService $fixture "http://127.0.0.1:$FixturePort/health" $fixtureLog
    }
    $env:USERX_EXTERNAL_TOKEN = (& $node -p 'require(''node:crypto'').randomBytes(32).toString(''hex'')').Trim()
    if ($env:USERX_EXTERNAL_TOKEN -cnotmatch '^[a-f0-9]{64}$') { throw 'Could not create a local MCP credential.' }
    $serviceLog = Join-Path $logDir 'service-error.log'
    $service = Start-Process -FilePath $node -ArgumentList 'packages/local-product/server.mjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardError $serviceLog -RedirectStandardOutput (Join-Path $logDir 'service.log')
    $children += $service
    Wait-LocalService $service $url $serviceLog

    $credential = ConvertFrom-SecureString (ConvertTo-SecureString $env:USERX_EXTERNAL_TOKEN -AsPlainText -Force)
    $record = @{ pid = $service.Id; started = $service.StartTime.ToUniversalTime().Ticks.ToString(); credential = $credential } | ConvertTo-Json -Compress
    [IO.File]::WriteAllText($descriptor, $record)
    Write-Host "UserX is ready at $url"
    $launcher = (Join-Path $PSScriptRoot 'Start-UserX.ps1').Replace("'", "''")
    Write-Host "Connect Codex from PowerShell with & '$launcher' -Connect -Port $Port"
    if (!$NoBrowser) { Start-Process $url }
    if (!$DashboardOnly) { Invoke-ConnectedCodex $codex }
    Write-Host 'Keep this window open while using UserX. Press Ctrl+C to stop it.'
    while (!$service.HasExited) { Start-Sleep -Milliseconds 500 }
    if ($service.ExitCode -ne 0) { throw "UserX stopped. See $serviceLog." }
} finally {
    if ($record -and (Test-Path -LiteralPath $descriptor) -and [IO.File]::ReadAllText($descriptor) -eq $record) {
        Remove-Item -LiteralPath $descriptor -ErrorAction SilentlyContinue
    }
    foreach ($child in $children) {
        if (!$child.HasExited) { Stop-Process -InputObject $child -ErrorAction SilentlyContinue }
    }
    foreach ($name in $previousEnvironment.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previousEnvironment[$name], 'Process')
    }
    Pop-Location
}
