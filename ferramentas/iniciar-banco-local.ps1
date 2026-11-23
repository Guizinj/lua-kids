# Confere a proteção específica antes de manter o Supabase local ativo.
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)

$nomeRegraLuaKids = 'LuaKids-Supabase-Local-Bloquear-Remoto'
$regraLuaKids = Get-NetFirewallRule -Name $nomeRegraLuaKids -ErrorAction SilentlyContinue
if (-not $regraLuaKids -or $regraLuaKids.Enabled -ne 'True' -or
    $regraLuaKids.Action -ne 'Block' -or $regraLuaKids.Direction -ne 'Inbound' -or
    $regraLuaKids.Group -ne 'Lua Kids Desenvolvimento' -or $regraLuaKids.Profile -ne 'Any') {
    throw 'A proteção das portas ainda precisa ser aplicada/revisada. Consulte supabase/LEIA-ME.md antes de iniciar.'
}

$filtroPortasLuaKids = $regraLuaKids | Get-NetFirewallPortFilter
$filtroEnderecosLuaKids = $regraLuaKids | Get-NetFirewallAddressFilter
$portasEsperadasLuaKids = @('54321', '54322', '54323')
$enderecosEsperadosLuaKids = @('Any')
if ($filtroPortasLuaKids.Protocol -ne 'TCP' -or
    (Compare-Object ($filtroPortasLuaKids.LocalPort | Sort-Object) ($portasEsperadasLuaKids | Sort-Object)) -or
    (Compare-Object ($filtroEnderecosLuaKids.RemoteAddress | Sort-Object) ($enderecosEsperadosLuaKids | Sort-Object)) -or
    (Get-NetFirewallProfile | Where-Object { $_.Enabled -ne $true })) {
    throw 'Os filtros/perfis do Firewall precisam de revisão antes de iniciar o ambiente local.'
}

$env:SUPABASE_TELEMETRY_DISABLED = '1'
$env:DO_NOT_TRACK = '1'
# A CLI retorna credenciais locais; o apoio Node captura a saída só em memória.
node ferramentas/iniciar-stack-local.cjs
exit $LASTEXITCODE
