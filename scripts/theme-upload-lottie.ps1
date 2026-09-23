Add-Type -AssemblyName System.IO.Compression

$path = (Resolve-Path (Join-Path $PSScriptRoot '../public/uploading.lottie')).Path
$archive = [System.IO.Compression.ZipFile]::OpenRead($path)
try {
  $entries = @{}
  foreach ($entry in $archive.Entries) {
    $reader = [System.IO.StreamReader]::new($entry.Open())
    try { $entries[$entry.FullName] = $reader.ReadToEnd() }
    finally { $reader.Dispose() }
  }
}
finally { $archive.Dispose() }

$animation = $entries['a/Main Scene.json'] | ConvertFrom-Json -AsHashtable -Depth 100
$manifest = $entries['manifest.json'] | ConvertFrom-Json -AsHashtable -Depth 100
$slotNames = @{
  '0.3765' = 'upload-arrow'
  '0.4627' = 'upload-trails'
  '0.9529' = 'upload-background'
}
$animation.slots = @{}

function Set-ColorSlots($shapes) {
  foreach ($shape in $shapes) {
    if ($shape.c -and $shape.c.k -is [array]) {
      $key = [string]$shape.c.k[0]
      $slot = $slotNames[$key]
      if (-not $slot) { throw "Unexpected animation color: $key" }
      $shape.c.sid = $slot
      $animation.slots[$slot] = @{ p = @{ a = 0; k = $shape.c.k } }
    }
    if ($shape.it) { Set-ColorSlots $shape.it }
  }
}

foreach ($layer in $animation.layers) {
  if ($layer.shapes) { Set-ColorSlots $layer.shapes }
}
foreach ($asset in $animation.assets) {
  foreach ($layer in $asset.layers) {
    if ($layer.shapes) { Set-ColorSlots $layer.shapes }
  }
}

if ($animation.slots.Count -ne 3) { throw "Expected three color slots, got $($animation.slots.Count)" }

$manifest.themes = @(@{ id = 'dark'; name = 'Dark' })
$manifest.animations[0].themes = @('dark')
$entries['manifest.json'] = $manifest | ConvertTo-Json -Depth 100 -Compress
$entries['a/Main Scene.json'] = $animation | ConvertTo-Json -Depth 100 -Compress
$entries['t/dark.json'] = @{
  rules = @(
    @{ id = 'upload-arrow'; type = 'Color'; value = @(0.86, 0.88, 0.91) }
    @{ id = 'upload-trails'; type = 'Color'; value = @(0.65, 0.69, 0.75) }
    @{ id = 'upload-background'; type = 'Color'; value = @(0.10, 0.13, 0.19) }
  )
} | ConvertTo-Json -Depth 100 -Compress

$tempPath = "$path.tmp"
try {
  $output = [System.IO.Compression.ZipFile]::Open($tempPath, [System.IO.Compression.ZipArchiveMode]::Create)
  try {
    foreach ($name in $entries.Keys) {
      $entry = $output.CreateEntry($name, [System.IO.Compression.CompressionLevel]::Optimal)
      $writer = [System.IO.StreamWriter]::new($entry.Open())
      try { $writer.Write($entries[$name]) }
      finally { $writer.Dispose() }
    }
  }
  finally { $output.Dispose() }
  Move-Item -LiteralPath $tempPath -Destination $path -Force
}
finally {
  if (Test-Path -LiteralPath $tempPath) { Remove-Item -LiteralPath $tempPath }
}
