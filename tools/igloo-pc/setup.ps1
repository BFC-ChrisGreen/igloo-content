# Igloo PC setup: keeps a copy of Built-Games on this PC that updates itself from GitHub.
# Run once, in PowerShell on the Igloo PC:
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# (or download just this file from GitHub and run it the same way).
#
# What it does:
#   1. Checks Git for Windows is installed (installs it with winget if you say yes).
#   2. Downloads only Built-Games/ and tools/igloo-pc/ from the repo to C:\IglooContent\igloo-content
#      (no Unity project, no big files). The first time, Git opens a GitHub sign-in in the browser.
#   3. Adds a scheduled task that updates it each time anyone logs in, and an
#      "Update Igloo games" shortcut on the desktop.
#   4. Prints the address to put in Igloo Core Engine.

param(
  [string]$Folder = 'C:\IglooContent\igloo-content',
  [string]$Repo = 'https://github.com/BFC-ChrisGreen/igloo-content'
)
$ErrorActionPreference = 'Stop'

function Say($t, $c = 'Cyan') { Write-Host $t -ForegroundColor $c }

# ---------------------------------------------------------------- 1. Git
if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Say 'Git for Windows is not installed.' 'Yellow'
  $a = Read-Host 'Install it now with winget? (y/n)'
  if ($a -ne 'y') { Say 'Install Git from https://git-scm.com/download/win, then run this again.' 'Yellow'; exit 1 }
  winget install --id Git.Git -e --source winget --accept-package-agreements --accept-source-agreements
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Say 'Git installed. Close this window, open a new PowerShell and run this again.' 'Yellow'; exit 1 }
}

# ---------------------------------------------------------------- 2. the games
$env:GIT_LFS_SKIP_SMUDGE = '1'   # Built-Games has no LFS files; skip the rest of the repo's big files
if (Test-Path (Join-Path $Folder '.git')) {
  Say "Already set up in $Folder. Updating..."
  git -C $Folder pull --ff-only
} else {
  New-Item -ItemType Directory -Force -Path (Split-Path $Folder) | Out-Null
  Say "Downloading the games to $Folder (a GitHub sign-in may open in your browser)..."
  git clone --filter=blob:none --sparse $Repo $Folder
  if ($LASTEXITCODE -ne 0) { Say 'The download failed. Check the internet connection and that this GitHub account can see the repo.' 'Red'; exit 1 }
  git -C $Folder sparse-checkout set Built-Games tools/igloo-pc
}

# ---------------------------------------------------------------- 3. automatic updates and a desktop shortcut
$update = Join-Path $Folder 'tools\igloo-pc\update-games.cmd'
$action = New-ScheduledTaskAction -Execute 'cmd.exe' -Argument "/c `"`"$update`" quiet`""
$trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName 'Update Igloo games' -Action $action -Trigger $trigger -Settings $settings -Description 'Updates the Igloo games from GitHub at log-in' -Force | Out-Null
Say 'Added the scheduled task "Update Igloo games" (runs at every log-in).'

$desk = [Environment]::GetFolderPath('Desktop')
$sh = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path $desk 'Update Igloo games.lnk'))
$sh.TargetPath = $update; $sh.WorkingDirectory = $Folder; $sh.Save()
Say 'Added an "Update Igloo games" shortcut to the desktop.'

# ---------------------------------------------------------------- 4. what to put in ICE
$url = 'file:///' + ($Folder -replace '\\', '/') + '/Built-Games/index.html?mode=igloo&cube=2048'
Say ''
Say 'Done. In Igloo Core Engine, add ONE WebView for the launcher:' 'Green'
Say "  URL:        $url" 'Green'
Say '  Resolution: 7680 x 3840, Dynamic Browser Resolution off' 'Green'
Say '  Effects:    Add Effect > True Perspective' 'Green'
Say 'Save it. Every game opens inside that WebView, so you never need another one.' 'Green'
Say "To use the Igloo Remote, run `"$Folder\Built-Games\Igloo Remote\Igloo Remote.exe`" and add &remote=8800 to the URL." 'Green'
