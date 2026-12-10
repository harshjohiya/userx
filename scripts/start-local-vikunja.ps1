param(
    [Parameter(Mandatory)]
    [ValidateSet('Vikunja', 'UserX')]
    [string]$Service,
    [ValidateSet('baseline', 'fault', 'recovery', 'diagnostic')]
    [string]$Mode = 'baseline'
)

$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ($Service -eq 'Vikunja') {
        $root = (Resolve-Path '.artifacts/vikunja-onboarding').Path
        $binary = Join-Path $root 'release/vikunja-v2.8.0-windows-4.0-amd64.exe'
        $sha256 = '37be525710b74c2b03f116828334f060c24a50b03a11a3455aa784f07ee7463f'
        if ((Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash -ne $sha256) {
            throw 'The installed Vikunja executable failed its SHA-256 check.'
        }
        $db = Join-Path $root ('manual-' + [guid]::NewGuid())
        New-Item -ItemType Directory -Path $db | Out-Null
        $env:VIKUNJA_SERVICE_INTERFACE = '127.0.0.1:3456'
        $env:VIKUNJA_SERVICE_PUBLICURL = 'http://127.0.0.1:3456/'
        $env:VIKUNJA_AUTH_LOCAL_ENABLED = 'true'
        $env:VIKUNJA_SERVICE_ENABLEREGISTRATION = 'true'
        $env:VIKUNJA_SERVICE_SECRET = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        $env:VIKUNJA_DATABASE_TYPE = 'sqlite'
        $env:VIKUNJA_DATABASE_PATH = Join-Path $db 'vikunja.db'
        $env:VIKUNJA_RATELIMIT_NOAUTHLIMIT = '1000'
        Set-Location -LiteralPath $db
        & $binary
    } else {
        $env:USERX_VIKUNJA_FIXTURE = '1'
        $env:USERX_VIKUNJA_MODE = $Mode
        $env:USERX_START_PROJECT = 'vikunja'
        $env:USERX_PORT = '4180'
        $env:USERX_WORKSPACE = '.artifacts/vikunja-onboarding/personal-userx/workspace.json'
        node packages/local-product/server.mjs
    }
    if ($LASTEXITCODE) { exit $LASTEXITCODE }
} finally {
    Pop-Location
}
