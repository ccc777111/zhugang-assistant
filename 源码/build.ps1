param([string]$Sdk = "$PSScriptRoot\..\sdk",[string]$Destination = "$PSScriptRoot\..\bin")
$ErrorActionPreference='Stop'
New-Item -ItemType Directory -Force -Path $Destination | Out-Null
$refs=@('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll')
$libs=@("$Sdk\runtimes\win-x64\native\WebView2Loader.dll") + @($refs | ForEach-Object {"$Sdk\lib\net462\$_"})
foreach($lib in $libs){
    $sig=Get-AuthenticodeSignature -LiteralPath $lib
    if($sig.Status -ne 'Valid' -or $sig.SignerCertificate.Subject -notlike 'CN=Microsoft Corporation,*'){throw "Invalid Microsoft SDK signature: $lib"}
    Copy-Item -LiteralPath $lib -Destination $Destination -Force
}
Copy-Item -LiteralPath "$Sdk\LICENSE.txt","$Sdk\NOTICE.txt" -Destination $Destination -Force
$flags=@('/nologo','/target:winexe','/optimize+','/platform:x64','/codepage:65001','/r:System.Web.Extensions.dll',"/win32manifest:$PSScriptRoot\app.manifest","/out:$Destination\Zhugang.exe")
foreach($ref in $refs){$flags+="/r:$Destination\$ref"}
foreach($file in 'desk.html','driver.js','logic.js','app.js','demo.html','tests.js'){$flags+="/resource:$PSScriptRoot\$file,$file"}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" @flags "$PSScriptRoot\App.cs"
if($LASTEXITCODE){throw 'Build failed'}
