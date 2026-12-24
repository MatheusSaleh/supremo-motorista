# Gera as vozes temporárias dos pilotos do Studio com as vozes locais do Windows.
# Uso: powershell -File scripts/gerar-vozes-ensaio.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$dll = [IO.Path]::Combine([Runtime.InteropServices.RuntimeEnvironment]::GetRuntimeDirectory(), 'System.Runtime.WindowsRuntime.dll')
Add-Type -Path $dll
[Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime] | Out-Null
[Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime] | Out-Null
$asTask = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
  $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1'
} | Select-Object -First 1

function Await-Op($op, [Type]$type) {
  $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op))
  $task.Wait()
  $task.Result
}

function WavSeconds([string]$path) {
  $bytes = [IO.File]::ReadAllBytes($path)
  $i = 12
  $rate = 0; $channels = 0; $bits = 0; $data = 0
  while ($i -lt $bytes.Length - 8) {
    $id = [Text.Encoding]::ASCII.GetString($bytes, $i, 4)
    $size = [BitConverter]::ToInt32($bytes, $i + 4)
    if ($id -eq 'fmt ') {
      $channels = [BitConverter]::ToInt16($bytes, $i + 10)
      $rate = [BitConverter]::ToInt32($bytes, $i + 12)
      $bits = [BitConverter]::ToInt16($bytes, $i + 22)
    }
    if ($id -eq 'data') { $data = $size; break }
    $i += 8 + $size + ($size % 2)
  }
  [math]::Round($data / ($rate * $channels * ($bits / 8)), 3)
}

$voices = @{
  josue = @{ name = 'Microsoft Daniel'; rate = 0.96; pitch = 0.84 }
  caixeta = @{ name = 'Microsoft Daniel'; rate = 0.88; pitch = 1.04 }
  dulce = @{ name = 'Microsoft Maria'; rate = 1.02; pitch = 0.94 }
  protocolista = @{ name = 'Microsoft Maria'; rate = 0.90; pitch = 0.86 }
  secretaria = @{ name = 'Microsoft Maria'; rate = 0.92; pitch = 1.02 }
}
$available = @{}
foreach ($voice in [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices) { $available[$voice.DisplayName] = $voice }

$lines = Get-Content -Raw (Join-Path $PSScriptRoot 'vozes-pilotos.json') | ConvertFrom-Json
$report = @()
$synth = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::new()
try {
  foreach ($line in $lines) {
    $profile = $voices[$line.speaker]
    if (-not $profile) { throw "Sem perfil de voz para $($line.speaker)." }
    $voice = $available[$profile.name]
    if (-not $voice) { throw "A voz $($profile.name) não está instalada neste Windows." }
    $synth.Voice = $voice
    $synth.Options.SpeakingRate = $profile.rate
    $synth.Options.AudioPitch = $profile.pitch
    $dir = Join-Path $root "public\audio\studio\$($line.episode)"
    New-Item -ItemType Directory -Force -Path $dir | Out-Null
    $stream = Await-Op ($synth.SynthesizeTextToStreamAsync([string]$line.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
    $reader = [Windows.Storage.Streams.DataReader]::new($stream.GetInputStreamAt(0))
    Await-Op ($reader.LoadAsync([uint32]$stream.Size)) ([uint32]) | Out-Null
    $bytes = New-Object byte[] $stream.Size
    $reader.ReadBytes($bytes)
    $out = Join-Path $dir $line.file
    [IO.File]::WriteAllBytes($out, $bytes)
    $seconds = WavSeconds $out
    $report += [pscustomobject]@{ episode = $line.episode; file = $line.file; speaker = $line.speaker; seconds = $seconds; text = $line.text }
    Write-Output ("{0}/{1} {2}s" -f $line.episode, $line.file, $seconds)
    $reader.Dispose()
    $stream.Dispose()
  }
} finally {
  $synth.Dispose()
}
$json = $report | ConvertTo-Json
[IO.File]::WriteAllText((Join-Path $root 'scripts\vozes-pilotos-duracao.json'), $json)
