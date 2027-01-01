$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$signing = Join-Path $env:LOCALAPPDATA 'AseKweKesan\signing'
$credential = Import-Clixml -LiteralPath (Join-Path $signing 'credential.xml')
try {
    $env:ASE_KEYSTORE_PATH = Join-Path $signing 'release.jks'
    $env:ASE_KEY_ALIAS = $credential.UserName
    $env:ASE_KEYSTORE_PASSWORD = $credential.GetNetworkCredential().Password
    $env:ASE_KEY_PASSWORD = $credential.GetNetworkCredential().Password
    & python (Join-Path $root 'tools\release.py')
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao construir o release.' }
    $signer = Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat'
    $apk = Join-Path $root 'android\app\build\outputs\apk\release\app-release.apk'
    $cert = & $signer verify --print-certs $apk
    if ($LASTEXITCODE -ne 0 -or ($cert -join '') -notmatch 'fe997db3ca62bd2ba5dc2aa916c2ee280899dc7a8f7abbb140846b501bdad4e3') {
        throw 'A assinatura não corresponde à versão oficial.'
    }
    Write-Host 'Assinatura oficial verificada.'
} finally {
    Remove-Item Env:ASE_KEYSTORE_PATH,Env:ASE_KEY_ALIAS,Env:ASE_KEYSTORE_PASSWORD,Env:ASE_KEY_PASSWORD -ErrorAction SilentlyContinue
    Remove-Variable credential -ErrorAction SilentlyContinue
}
