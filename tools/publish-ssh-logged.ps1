param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-zA-Z0-9_-]+(?:[.][a-zA-Z0-9_-]+)*$')][string]$PackageName,
    [switch]$ValidateOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dist = Join-Path $root 'dist'
$package = Join-Path $dist $PackageName
$logDir = Join-Path $root 'logs\ssh'
New-Item -ItemType Directory -Force -Path $logDir | Out-Null
$log = Join-Path $logDir ((Get-Date -Format 'yyyyMMdd-HHmmss') + '-' + $PackageName + '-' + $PID + '.log')
function Write-DeployLog([string]$message) {
    $line = '[' + (Get-Date -Format 'yyyy-MM-dd HH:mm:ss') + '] ' + $message
    Write-Host $line
    Add-Content -LiteralPath $log -Value $line -Encoding UTF8
}
function ConvertTo-DeployLogLines([string]$text) {
    $clean = [regex]::Replace($text, '\x1B\[[0-?]*[ -/]*[@-~]', '')
    $clean = [regex]::Replace($clean, '[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]', '')
    foreach ($part in ($clean -split '[\r\n]+')) {
        $line = $part.Trim()
        if (!$line -or $line -match '^(Scanning (processes|linux images)|[0-9]+%\s*\[)') { continue }
        $line
    }
}
function Invoke-LoggedCommand([string]$command, [string[]]$arguments) {
    Write-DeployLog ("Executando " + $command + ". Digite a senha somente no terminal se solicitada.")
    $oldPreference = $ErrorActionPreference
    $ErrorActionPreference = 'Continue'
    try {
        & $command @arguments 2>&1 | ForEach-Object {
            foreach ($line in (ConvertTo-DeployLogLines $_.ToString())) {
                Write-Host $line
                Add-Content -LiteralPath $log -Value $line -Encoding UTF8
            }
        }
        $code = $LASTEXITCODE
    } finally { $ErrorActionPreference = $oldPreference }
    Write-DeployLog ("Codigo de saida: " + $code)
    return $code
}
$exitCode = 1
try {
    Write-DeployLog ("Inicio: " + $PackageName)
    if (!(Test-Path -LiteralPath (Join-Path $package 'publicar.sh'))) { throw 'Pacote ou publicar.sh ausente.' }
    if ($ValidateOnly) {
        $sample = [char]27 + '[2K' + '          OK API' + [char]13 + '   Scanning processes... [====]'
        $clean = @(ConvertTo-DeployLogLines $sample)
        if ($clean.Count -ne 1 -or $clean[0] -ne 'OK API') { throw 'Falha na limpeza do log.' }
        $exitCode = Invoke-LoggedCommand 'cmd.exe' @('/c', 'echo Teste de captura local')
        Write-DeployLog 'Validacao local concluida. SSH nao executado.'
    } else {
        Push-Location $dist
        try {
            $exitCode = Invoke-LoggedCommand 'scp' @('-r', $PackageName, 'root@2.24.124.76:/tmp/')
            if ($exitCode -eq 0) {
                $exitCode = Invoke-LoggedCommand 'ssh' @('-t', 'root@2.24.124.76', ('bash /tmp/' + $PackageName + '/publicar.sh'))
            }
        } finally { Pop-Location }
    }
} catch {
    Write-DeployLog ('ERRO: ' + $_.Exception.Message)
    $exitCode = 1
}
Write-DeployLog ("Finalizado com codigo " + $exitCode + ". Log: " + $log)
exit $exitCode
