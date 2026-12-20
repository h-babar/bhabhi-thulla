param([Parameter(Mandatory=$true)][string]$Path)
$ErrorActionPreference="Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Path))
$count=0
$failed=@()
try{
 foreach($item in $zip.Entries){
  if($item.FullName -notmatch '/arm64-v8a/.*\.so$'){continue}
  $count++
  $reader=[IO.BinaryReader]::new($item.Open())
  try{$b=$reader.ReadBytes(65536)}finally{$reader.Dispose()}
  if([BitConverter]::ToUInt32($b,0) -ne 0x464c457f -or $b[4] -ne 2){throw "Invalid ELF"}
  $base=[BitConverter]::ToUInt64($b,32)
  $step=[BitConverter]::ToUInt16($b,54)
  $n=[BitConverter]::ToUInt16($b,56)
  for($i=0;$i -lt $n;$i++){
   $off=$base+$i*$step
   if([BitConverter]::ToUInt32($b,$off) -ne 1){continue}
   if([BitConverter]::ToUInt64($b,($off+48)) -lt 16384 -or ([BitConverter]::ToUInt64($b,($off+8))%16384) -ne ([BitConverter]::ToUInt64($b,($off+16))%16384)){
    $failed+=$item.FullName;break
   }
  }
 }
}finally{$zip.Dispose()}
Write-Output "ARM64 libraries $count, incompatible $($failed.Count)"
if(!$count -or $failed.Count){$failed;throw "16 KB alignment failed"}
