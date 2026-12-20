param([switch]$Setup)
$ErrorActionPreference="Stop"
$dir=Join-Path $env:LOCALAPPDATA 'ThullaPrivate'
$vault=Join-Path $dir 'backup.dpapi'
if ($Setup) {
 if(Test-Path -LiteralPath $vault){throw 'Existing vault protected.'}
 New-Item -ItemType Directory -Force -Path $dir|Out-Null
 $secret=Read-Host 'Restricted read-only Neon database URL' -AsSecureString
 $url=[System.Net.NetworkCredential]::new('backup',$secret).Password
 if($url -notmatch '^postgres(ql)?://thulla_backup:[^@]+@[^/]+\.neon\.tech/neondb'){throw 'Invalid backup connection'}
 $bytes=New-Object byte[] 32
 [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
 ConvertTo-SecureString ($url+'|'+[Convert]::ToBase64String($bytes)) -AsPlainText -Force |ConvertFrom-SecureString|Set-Content -LiteralPath $vault
}
$secure=Get-Content -LiteralPath $vault|ConvertTo-SecureString
[System.Net.NetworkCredential]::new('backup',$secure).Password | node (Join-Path $PSScriptRoot 'backup.mjs')
if($LASTEXITCODE -ne 0){throw 'Backup failed'}
