#Requires -Version 7.0
# Build the same installable folder that players get from GitHub Releases.
# A test profile also contains saves, logs and other mods. Naming each
# file keeps those out, even when you work in a busy directory.
param([string] $Destination = $PSScriptRoot)
$ErrorActionPreference = 'Stop'
$source = Join-Path $PSScriptRoot 'local.vesper'
$manifest = Get-Content -Raw -LiteralPath (Join-Path $source 'mod.json') | ConvertFrom-Json
if ($manifest.id -ne 'local.vesper' -or $manifest.script -ne 'main.js' -or
    $manifest.version -notmatch '^\d+\.\d+\.\d+$') { throw 'Unexpected Vesper manifest' }
# List every model explicitly. A missing file should stop the build before
# it creates the ZIP. A wildcard would silently omit that model and could
# also ship an artist's backup copy from the same folder.
# Dropnauts includes the Workshop preview in the mod hash. Keep the
# same PNG in both downloads so players from either source match.
$files = @(
    'README.md',
    'arsenal.js',
    'damage.js',
    'data/00-shells.json',
    'data/01-beams.json',
    'data/02-dynasty.json',
    'data/03-machines.json',
    'data/04-flight.json',
    'desktop.js',
    'drives.js',
    'fleet.js',
    'flight.js',
    'formation.js',
    'hostility.js',
    'invasion.js',
    'main.js',
    'mod.json',
    'models.js',
    'models/Cairn-Guard.glb',
    'models/Cantor.glb',
    'models/Death-Chime.glb',
    'models/Descent-Gate.glb',
    'models/Hollow-Regent.glb',
    'models/Needle-Driver.glb',
    'models/Needle.glb',
    'models/Nightspire.glb',
    'models/Pallbearer.glb',
    'models/Prism-Barge.glb',
    'models/Razor-Atmospheric.glb',
    'models/Razor-Orbital.glb',
    'models/Splinter-Array.glb',
    'models/Star-Furnace.glb',
    'models/Tomb-Obelisk.glb',
    'models/Vesper-Skimmer.glb',
    'models/Wisp.glb',
    'preview.png',
    'props/barge.json',
    'props/chimeModel.json',
    'props/descent.json',
    'props/furnaceModel.json',
    'props/needleGunModel.json',
    'props/nightspire.json',
    'props/obelisk.json',
    'props/obeliskTurret.json',
    'props/prism.json',
    'props/razorModel.json',
    'props/skimmer.json',
    'props/skimmerTurret.json',
    'props/splinterModel.json',
    'props/wing.json',
    'props/wispModel.json',
    'registry.json',
    'script.js',
    'sfx/combat/chime.wav',
    'sfx/combat/furnace.wav',
    'sfx/combat/manifest.json',
    'sfx/combat/needleGun.wav',
    'sfx/combat/prismRay.wav',
    'sfx/combat/return.wav',
    'sfx/combat/seal.wav',
    'sfx/combat/splinter.wav',
    'sfx/impact/death1.wav',
    'sfx/impact/death2.wav',
    'sfx/impact/death3.wav',
    'sfx/impact/hit1.wav',
    'sfx/impact/hit2.wav',
    'sfx/impact/hit3.wav',
    'sfx/impact/manifest.json',
    'sfx/voice/vesper/armor.wav',
    'sfx/voice/vesper/crown.wav',
    'sfx/voice/vesper/fire.wav',
    'sfx/voice/vesper/flank.wav',
    'sfx/voice/vesper/hold.wav',
    'sfx/voice/vesper/lock.wav',
    'sfx/voice/vesper/lost.wav',
    'sfx/voice/vesper/manifest.json',
    'sfx/voice/vesper/mark.wav',
    'sfx/voice/vesper/ranks.wav',
    'sfx/voice/vesper/repeat.wav',
    'sfx/voice/vesper/rise.wav',
    'sfx/voice/vesper/wake.wav',
    'shells.js',
    'voices.js'
)
$content = @{}
foreach ($name in $files) {
    $content[$name] = [IO.File]::ReadAllBytes((Join-Path $source $name))
    if ($name.EndsWith('.js') -and [Text.Encoding]::UTF8.GetString($content[$name]) -match 'VESPERTEST|local.vespertest|test-instrumented') { throw "Playtest code in $name" }
}
$guide = [Text.Encoding]::UTF8.GetString($content['README.md'])
if (-not $guide.StartsWith("# Vesper Dynasty $($manifest.version)" + [char]10) -and
    -not $guide.StartsWith("# Vesper Dynasty $($manifest.version)" + [char]13)) {
    throw 'Update the field guide to match the manifest first'
}
$outDir = (Resolve-Path -LiteralPath $Destination).Path
$file = Join-Path $outDir "Vesper-Dynasty-$($manifest.version).zip"
# Use stable file order, paths and timestamps. A rebuild on the same runtime
# should have the same checksum even if the checkout happened weeks later.
# CreateNew also protects earlier release files from accidental replacement.
$stream = [IO.File]::Open($file, [IO.FileMode]::CreateNew)
try {
    $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Create)
    try {
        foreach ($name in $files) {
            $entry = $zip.CreateEntry("local.vesper/$name", [IO.Compression.CompressionLevel]::Optimal)
            $entry.LastWriteTime = [DateTimeOffset]::new(2000, 1, 1, 0, 0, 0, [TimeSpan]::Zero)
            $entry.ExternalAttributes = 0
            $part = $entry.Open()
            try { $part.Write($content[$name], 0, $content[$name].Length) }
            finally { $part.Dispose() }
        }
    } finally { $zip.Dispose() }
} finally { $stream.Dispose() }
$hash = (Get-FileHash -Algorithm SHA256 -LiteralPath $file).Hash.ToLowerInvariant()
"$hash  $([IO.Path]::GetFileName($file))"
