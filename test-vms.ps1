# Script de test pour vérifier les connexions backend
# Usage: .\test-vms.ps1

param(
    [string]$BackendMasterIP = "192.168.1.132",
    [string]$BackendSlaveIP = "192.168.1.133",
    [string]$PgMasterIP = "192.168.1.128",
    [string]$PgSlaveIP = "192.168.1.131"
)

Write-Host "🧪 Test des VMs Backend" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

function Test-BackendHealth {
    param([string]$IP, [string]$Name)
    
    Write-Host "Testing $Name ($IP)..." -ForegroundColor Yellow
    try {
        $response = Invoke-RestMethod -Uri "http://${IP}:5000/api/health" -TimeoutSec 5
        Write-Host "  ✅ Status: $($response.status)" -ForegroundColor Green
        Write-Host "  ⏱️  Uptime: $([math]::Round($response.uptime, 2))s" -ForegroundColor Green
        Write-Host "  🕐 Timestamp: $($response.timestamp)" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "  ❌ Erreur: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
    Write-Host ""
}

function Test-QuotesEndpoint {
    param([string]$IP, [string]$Name)
    
    Write-Host "Testing $Name Quotes Endpoint ($IP)..." -ForegroundColor Yellow
    try {
        $response = Invoke-RestMethod -Uri "http://${IP}:5000/api/quotes" -TimeoutSec 5
        Write-Host "  ✅ Nombre de citations: $($response.Count)" -ForegroundColor Green
        return $true
    } catch {
        Write-Host "  ❌ Erreur: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
    Write-Host ""
}

function Test-PostgresConnection {
    param([string]$IP, [string]$Name)
    
    Write-Host "Testing PostgreSQL Connection to $Name ($IP)..." -ForegroundColor Yellow
    try {
        $result = Test-NetConnection -ComputerName $IP -Port 5432 -WarningAction SilentlyContinue
        if ($result.TcpTestSucceeded) {
            Write-Host "  ✅ Port 5432 accessible" -ForegroundColor Green
            return $true
        } else {
            Write-Host "  ❌ Port 5432 non accessible" -ForegroundColor Red
            return $false
        }
    } catch {
        Write-Host "  ❌ Erreur: $($_.Exception.Message)" -ForegroundColor Red
        return $false
    }
    Write-Host ""
}

# Test PostgreSQL VMs
Write-Host "🗄️  Test des bases de données PostgreSQL" -ForegroundColor Magenta
Write-Host "----------------------------------------" -ForegroundColor Magenta
Test-PostgresConnection -IP $PgMasterIP -Name "pg-master"
Test-PostgresConnection -IP $PgSlaveIP -Name "pg-slave"

# Test Backend VMs
Write-Host "🖥️  Test des serveurs Backend" -ForegroundColor Magenta
Write-Host "----------------------------------------" -ForegroundColor Magenta
$masterHealth = Test-BackendHealth -IP $BackendMasterIP -Name "backend-master"
$slaveHealth = Test-BackendHealth -IP $BackendSlaveIP -Name "backend-slave"

if ($masterHealth) {
    Test-QuotesEndpoint -IP $BackendMasterIP -Name "backend-master"
}

if ($slaveHealth) {
    Test-QuotesEndpoint -IP $BackendSlaveIP -Name "backend-slave"
}

# Résumé
Write-Host "📊 Résumé" -ForegroundColor Magenta
Write-Host "========" -ForegroundColor Magenta
Write-Host "pg-master (${PgMasterIP}:5432): " -NoNewline
Test-NetConnection -ComputerName $PgMasterIP -Port 5432 -WarningAction SilentlyContinue | Out-Null
if ($?) { Write-Host "✅" -ForegroundColor Green } else { Write-Host "❌" -ForegroundColor Red }

Write-Host "pg-slave (${PgSlaveIP}:5432): " -NoNewline
Test-NetConnection -ComputerName $PgSlaveIP -Port 5432 -WarningAction SilentlyContinue | Out-Null
if ($?) { Write-Host "✅" -ForegroundColor Green } else { Write-Host "❌" -ForegroundColor Red }

Write-Host "backend-master (${BackendMasterIP}:5000): " -NoNewline
if ($masterHealth) { Write-Host "✅" -ForegroundColor Green } else { Write-Host "❌" -ForegroundColor Red }

Write-Host "backend-slave (${BackendSlaveIP}:5000): " -NoNewline
if ($slaveHealth) { Write-Host "✅" -ForegroundColor Green } else { Write-Host "❌" -ForegroundColor Red }

Write-Host ""
Write-Host "🎉 Tests terminés!" -ForegroundColor Cyan
