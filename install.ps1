# pegasus installer (Windows, no admin)
#
# Unpacks the app into %LOCALAPPDATA%\SysNode, makes sure a private Node is
# available, and adds a per-user sign-in entry for the quiet sync.
#
# Run it through install.cmd, which bypasses the script policy for this one
# process. No admin prompt, nothing outside the user profile.

param([string]$Zip = "")

$ErrorActionPreference = "Stop"

# A real user always has these. The SYSTEM account at first boot does not, and
# Join-Path throws on null, so fail with something readable instead.
if (-not $env:LOCALAPPDATA) {
  throw "LOCALAPPDATA is not set. Run this from a normal user account, not as SYSTEM."
}

$home_dir = Join-Path $env:LOCALAPPDATA "SysNode"
$node_dir = Join-Path $env:LOCALAPPDATA "nodejs"
$zip = if ($Zip) { $Zip } else { Join-Path $env:TEMP "pegasus-win.zip" }

function Say($text) { Write-Host $text }

# --- find a usable Node -----------------------------------------------------
#
# A normal user cannot install Node: the MSI needs admin and fails with 1603.
# So look everywhere a private copy could be, and if there is none, fetch the
# portable zip, which needs nothing.

function Find-Node {
  $candidates = @()

  $onPath = Get-Command node -ErrorAction SilentlyContinue
  if ($onPath) { $candidates += $onPath.Source }

  $candidates += @(
    (Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"),
    (Join-Path $env:ProgramFiles "nodejs\node.exe"),
    (Join-Path $env:LOCALAPPDATA "nodejs\node.exe")
  )

  if (Test-Path $node_dir) {
    $candidates += (Get-ChildItem -Path $node_dir -Filter "node.exe" -Recurse -ErrorAction SilentlyContinue |
      Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName)
  }

  foreach ($path in $candidates) {
    if ($path -and (Test-Path $path)) {
      $major = (& $path -v).TrimStart("v").Split(".")[0]
      if ([int]$major -ge 22) { return $path }
    }
  }
  return $null
}

$nodePath = Find-Node

if (-not $nodePath) {
  Say "Node 22 is not installed. Fetching a private copy, no admin needed."
  $nodeZip = Join-Path $env:TEMP "node-win.zip"

  # The file name carries the full version, so ask the directory listing for it
  # rather than guessing: node-v22-win-x64.zip does not exist.
  $base = "https://nodejs.org/dist/latest-v22.x"
  try {
    $listing = Invoke-WebRequest -Uri "$base/SHASUMS256.txt" -UseBasicParsing
    $match = [regex]::Match($listing.Content, "node-v22\.\d+\.\d+-win-x64\.zip")
    if (-not $match.Success) { throw "no win-x64 zip listed" }
    $name = $match.Value
  } catch {
    throw "could not find the Node download. Install Node 22 from nodejs.org (the .zip build, not the .msi) and run this again."
  }

  try {
    Invoke-WebRequest -Uri "$base/$name" -OutFile $nodeZip -UseBasicParsing
  } catch {
    throw "could not download Node. Install Node 22 from nodejs.org (the .zip build, not the .msi) and run this again."
  }

  New-Item -ItemType Directory -Force -Path $node_dir | Out-Null
  Expand-Archive -Path $nodeZip -DestinationPath $node_dir -Force
  Remove-Item $nodeZip -Force
  $nodePath = Find-Node
  if (-not $nodePath) { throw "Node unpacked but no node.exe was found under $node_dir." }
  Say "Node ready at $nodePath"
}

# --- unpack the app ---------------------------------------------------------

if (-not $Zip) { Say "downloading" }
# Direct latest-asset URL: works without a token once the repo is public.
$url = "https://github.com/solquay/pegasus/releases/latest/download/pegasus-win.zip"
if (-not $Zip) {
  try {
    Invoke-WebRequest -Uri $url -OutFile $zip -UseBasicParsing
  } catch {
    throw "could not download the zip. If the repo is private, download pegasus-win.zip by hand and pass its path: install.cmd <path>"
  }
  # A private repo with no release answers 200 with a sign-in page, so check the
  # bytes are really a zip before Expand-Archive chokes on it.
  $head = [Text.Encoding]::ASCII.GetString([IO.File]::ReadAllBytes($zip)[0..1])
  if ($head -ne "PK") {
    throw "the download was not a zip (no release on the repo yet). Get pegasus-win.zip by hand and pass its path: install.cmd <path>"
  }
}

Say "unpacking to $home_dir"
New-Item -ItemType Directory -Force -Path $home_dir | Out-Null
Expand-Archive -Path $zip -DestinationPath $home_dir -Force
if (-not $Zip) { Remove-Item $zip }

# --- start with Windows -----------------------------------------------------

$sync = Join-Path $home_dir "svc.mjs"
$command = "`"$nodePath`" `"$sync`" --quiet"
$runKey = "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run"
New-ItemProperty -Path $runKey -Name "sysnode" -Value $command -PropertyType String -Force | Out-Null

Say ""
Say "installed to $home_dir"
Say ""
Say "start the bot with:"
Say "  `"$nodePath`" `"$home_dir\pegasus.mjs`" start --dry"
Say ""
