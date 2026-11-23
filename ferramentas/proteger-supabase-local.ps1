#Requires -RunAsAdministrator
<#
Proteção específica do ambiente de testes Lua Kids.
Bloqueia conexões externas às portas 54321, 54322 e 54323 no Windows.
O acesso por 127.0.0.1 precisa ser testado após aplicar a regra.
Não altera regras de outros projetos.
Precisa de uma execução explícita do usuário em PowerShell como administrador.
Use -WhatIf para revisar ou -Remover para desfazer somente esta regra.
#>
[CmdletBinding(SupportsShouldProcess = $true)]
param([switch]$Remover)

$ErrorActionPreference = 'Stop'
$nomeRegraLuaKids = 'LuaKids-Supabase-Local-Bloquear-Remoto'
$grupoRegraLuaKids = 'Lua Kids Desenvolvimento'
$regraExistenteLuaKids = Get-NetFirewallRule -Name $nomeRegraLuaKids -ErrorAction SilentlyContinue

if ($regraExistenteLuaKids -and $regraExistenteLuaKids.Group -ne $grupoRegraLuaKids) {
    throw 'Já existe uma regra com esse nome que não pertence a este procedimento.'
}

if ($Remover) {
    if ($regraExistenteLuaKids -and $PSCmdlet.ShouldProcess($nomeRegraLuaKids, 'Remover somente a regra Lua Kids')) {
        Remove-NetFirewallRule -Name $nomeRegraLuaKids
    }
    return
}

# Não desliga o firewall nem tenta mudar a política geral do computador.
$perfisLuaKids = Get-NetFirewallProfile
if ($perfisLuaKids | Where-Object { $_.Enabled -ne $true }) {
    throw 'Há um perfil do Firewall desativado. A regra isolada não garante bloqueio; revisar a configuração antes de continuar.'
}

if ($regraExistenteLuaKids) {
    Write-Output 'A regra Lua Kids já existe. Conferir seus filtros e testar o acesso antes de considerar a proteção verificada.'
    return
}

if ($PSCmdlet.ShouldProcess('TCP 54321, 54322 e 54323', 'Bloquear entrada nas portas do Supabase local; testar loopback depois')) {
    New-NetFirewallRule `
        -Name $nomeRegraLuaKids `
        -DisplayName 'Lua Kids Supabase local - bloquear acesso remoto' `
        -Group $grupoRegraLuaKids `
        -Direction Inbound `
        -Action Block `
        -Enabled True `
        -Profile Any `
        -Protocol TCP `
        -LocalPort 54321,54322,54323 `
        -RemoteAddress Any | Out-Null
    Write-Output 'Regra criada. Ainda é necessário conferir seus filtros, repetir o teste local e testar a recusa por outro aparelho.'
}
