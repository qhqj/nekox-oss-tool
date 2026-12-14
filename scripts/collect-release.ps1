[CmdletBinding()]
param()

$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$version = (Get-Content -LiteralPath (Join-Path $root 'package.json') -Raw -Encoding UTF8 | ConvertFrom-Json).version
$nsis = Join-Path $root 'src-tauri/target/release/bundle/nsis'
$packages = @(Get-ChildItem -LiteralPath $nsis -Filter "*_${version}_x64-setup.exe" -File)
if ($packages.Count -ne 1) { throw 'Expected exactly one Windows x64 NSIS installer for this version.' }

$output = Join-Path $root 'install'
$installer = Join-Path $output "Nekox-OSS-Tool-$version-windows-x64-setup.exe"
$archive = Join-Path $output "Nekox-OSS-Tool-$version-api.zip"
$api = Join-Path $output 'api'
foreach ($file in @('nekox.mjs', 'nekox.d.mts', 'types/oss.d.ts', 'cli.mjs', 'README.md', 'example.py', 'ali-oss-LICENSE.txt')) {
    if (-not (Test-Path -LiteralPath (Join-Path $api $file) -PathType Leaf)) { throw "Missing API asset: $file" }
}
Copy-Item -LiteralPath $packages[0].FullName -Destination $installer -Force
Compress-Archive -Path (Join-Path $api '*') -DestinationPath $archive -Force
$checksums = foreach ($path in @($installer, $archive)) {
    $hash = (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  $([System.IO.Path]::GetFileName($path))"
}
$checksums | Set-Content -LiteralPath (Join-Path $output 'SHA256SUMS.txt') -Encoding ascii
$checksums
