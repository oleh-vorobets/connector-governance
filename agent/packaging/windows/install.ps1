#Requires -Version 5.1
#Requires -PSEdition Desktop
#Requires -RunAsAdministrator

# Installs or upgrades the agent. Exit codes and folder permissions are described in INSTALL.md.
param([string]$Source = $PSScriptRoot)

Set-StrictMode -Version 2.0
$ErrorActionPreference = 'Stop'

$taskName       = 'ConnectorAgent'
$system         = 'S-1-5-18'
$administrators = 'S-1-5-32-544'
$users          = 'S-1-5-32-545'
$noAccess       = 0
$readAndExecute = 0x1200A9
$privateSddl    = 'O:BAD:P(A;OICI;FA;;;SY)(A;OICI;FA;;;BA)'
$readableSddl   = $privateSddl + '(A;OICI;0x1200a9;;;BU)'

$exitCode = 1
$stopped = $false

function Stop-Install([int]$code, [string]$message) {
  $script:exitCode = $code
  throw $message
}

# Unlike Test-Path, this also sees a link whose target is missing.
function Get-Attributes([string]$path) {
  try { return [IO.File]::GetAttributes($path) }
  catch [IO.FileNotFoundException], [IO.DirectoryNotFoundException] { return $null }
}

function Test-Access([string]$path, [int]$usersMay) {
  try { $acl = Get-Acl -LiteralPath $path } catch { return $false }
  $sid = [Security.Principal.SecurityIdentifier]
  if ($acl.GetOwner($sid).Value -notin $system, $administrators) { return $false }
  $usersCan = 0
  foreach ($rule in $acl.GetAccessRules($true, $true, $sid)) {
    if ($rule.AccessControlType -ne 'Allow') { return $false }
    if ($rule.IdentityReference.Value -in $system, $administrators) { continue }
    $rights = [int]$rule.FileSystemRights
    if ($rights -band (-bnot $usersMay)) { return $false }
    if ($rule.IdentityReference.Value -eq $users -and $rule.PropagationFlags -eq 'None') {
      $usersCan = $usersCan -bor $rights
    }
  }
  # Without read access ChatGPT desktop would not see the policy.
  return $usersCan -eq $usersMay
}

function Test-Folder([string]$path, [int]$usersMay) {
  $attributes = Get-Attributes $path
  if ($null -eq $attributes) { return $false }
  if (-not ($attributes -band [IO.FileAttributes]::Directory)) { return $false }
  if ($attributes -band [IO.FileAttributes]::ReparsePoint) { return $false }
  return Test-Access $path $usersMay
}

function Test-Contents([string]$path, [int]$usersMay) {
  foreach ($item in Get-ChildItem -LiteralPath $path -Recurse -Force) {
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { return $false }
    if (-not (Test-Access $item.FullName $usersMay)) { return $false }
  }
  return $true
}

function Move-Aside([string]$path) {
  $aside = '{0}.moved-aside-{1}' -f $path, [Guid]::NewGuid().ToString('N')
  try { [IO.Directory]::Move($path, $aside) }
  catch { Stop-Install 3 "Cannot move $path aside. A program may hold it open: $($_.Exception.Message)" }
  Write-Host "Moved $path to $aside. Nothing in it is used."
}

function New-ProtectedFolder([string]$path, [string]$sddl, [int]$usersMay) {
  $security = New-Object Security.AccessControl.DirectorySecurity
  $security.SetSecurityDescriptorSddlForm($sddl)
  [IO.Directory]::CreateDirectory($path, $security) | Out-Null
  # CreateDirectory accepts a folder that someone else created a moment earlier.
  if (-not (Test-Folder $path $usersMay)) {
    Stop-Install 3 "$path does not have the expected owner and permissions. Run the installation again."
  }
}

function Get-AgentTask {
  try { return Get-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction Stop }
  catch {
    if ($_.CategoryInfo.Category -eq 'ObjectNotFound') { return $null }
    throw
  }
}

# Any user can register a task under this name, but only an administrator one that runs as SYSTEM.
function Test-RunsAsSystem {
  $xml = [xml](Export-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction Stop)
  $principals = @($xml.GetElementsByTagName('UserId') | Where-Object { $_.ParentNode.Name -eq 'Principal' })
  return $principals.Count -eq 1 -and $principals[0].InnerText -eq $system
}

function Stop-Agent([string]$exe) {
  # Disabled first: the task would otherwise start the agent again within a minute.
  Disable-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction Stop | Out-Null
  $script:stopped = $true
  Stop-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction Stop
  $running = @(Get-Process -Name 'connector-agent' -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $exe })
  foreach ($process in $running) {
    if (-not $process.HasExited) { Stop-Process -InputObject $process -Force -ErrorAction SilentlyContinue }
    if (-not $process.WaitForExit(30000)) { Stop-Install 1 'The running agent did not stop.' }
  }
}

function Test-Settings([string]$path) {
  # The parser's own message could repeat the enrollment key.
  try { $settings = Get-Content -LiteralPath $path -Raw -Encoding UTF8 | ConvertFrom-Json } catch { return $false }
  foreach ($name in 'serverUrl', 'enrollmentKey') {
    if ($null -eq $settings -or $settings.PSObject.Properties.Name -notcontains $name) { return $false }
    if (-not $settings.$name) { return $false }
  }
  return $true
}

function Wait-Agent([string]$policyFile) {
  foreach ($attempt in 1..30) {
    if ((Get-AgentTask).State -eq 'Running' -and (Test-Path -LiteralPath $policyFile)) { return }
    Start-Sleep -Seconds 1
  }
  Stop-Install 4 'Installed, but the agent is not running or has written no policy after 30 seconds.'
}

try {
  if ([Environment]::Is64BitOperatingSystem -and -not [Environment]::Is64BitProcess) {
    Stop-Install 2 'Run this script in 64-bit PowerShell.'
  }
  $programData = [Environment]::GetFolderPath('CommonApplicationData')
  $program     = Join-Path ([Environment]::GetFolderPath('ProgramFiles')) 'ConnectorAgent'
  $exe         = Join-Path $program 'connector-agent.exe'
  $private     = Join-Path $programData 'ConnectorAgent'
  $openai      = Join-Path $programData 'OpenAI'
  $codex       = Join-Path $openai 'Codex'
  $newExe      = Join-Path $Source 'connector-agent.exe'
  $newTask     = Join-Path $Source 'connector-agent-task.xml'
  $newSettings = Join-Path $Source 'settings.json'

  # Everything that can be checked is checked before anything changes.
  foreach ($file in $newExe, $newTask) {
    if (-not (Test-Path -LiteralPath $file -PathType Leaf)) { Stop-Install 2 "$file is missing." }
  }
  $task = Get-AgentTask
  $upgrade = $null -ne $task -and (Test-RunsAsSystem)
  $keepPrivate = $upgrade -and (Test-Folder $private $noAccess)
  $replaceSettings = Test-Path -LiteralPath $newSettings -PathType Leaf
  if ($replaceSettings) {
    if (-not (Test-Settings $newSettings)) { Stop-Install 2 "$newSettings is not valid." }
  } elseif (-not ($keepPrivate -and (Test-Path -LiteralPath (Join-Path $private 'settings.json')))) {
    Stop-Install 2 "$newSettings is missing, and there are no installed settings to keep."
  }
  Write-Host $(if ($upgrade) { 'Upgrading.' } else { 'Installing for the first time.' })

  New-Item -ItemType Directory -Force -Path $program | Out-Null
  Copy-Item -LiteralPath $newExe -Destination "$exe.new" -Force

  if ($upgrade) { Stop-Agent $exe }
  elseif ($task) { Unregister-ScheduledTask -TaskName $taskName -TaskPath '\' -Confirm:$false -ErrorAction Stop }

  if (Test-Path -LiteralPath $exe) { Remove-Item -LiteralPath $exe -Force }
  Move-Item -LiteralPath "$exe.new" -Destination $exe

  # A first installation accepts no earlier ConnectorAgent folder, so no planted state.json either.
  if (-not $keepPrivate) {
    if ($null -ne (Get-Attributes $private)) { Move-Aside $private }
    New-ProtectedFolder $private $privateSddl $noAccess
  }
  if ($replaceSettings) { Copy-Item -LiteralPath $newSettings -Destination $private -Force }

  # OpenAI comes first: nobody can plant Codex once its parent is protected.
  foreach ($folder in $openai, $codex) {
    if ($null -ne (Get-Attributes $folder)) {
      $safe = Test-Folder $folder $readAndExecute
      if ($safe -and -not $upgrade -and $folder -eq $codex) { $safe = Test-Contents $folder $readAndExecute }
      if ($safe) { continue }
      Move-Aside $folder
    }
    New-ProtectedFolder $folder $readableSddl $readAndExecute
  }

  Register-ScheduledTask -TaskName $taskName -Xml (Get-Content -LiteralPath $newTask -Raw) -Force:$upgrade -ErrorAction Stop | Out-Null
  Start-ScheduledTask -TaskName $taskName -ErrorAction Stop
  Wait-Agent (Join-Path $codex 'requirements.toml')
  & $exe status
  $exitCode = 0
} catch {
  [Console]::Error.WriteLine("Installation failed: $($_.Exception.Message)")
  if ($stopped) {
    # The earlier policy should stay guarded even though the upgrade failed.
    Enable-ScheduledTask -TaskName $taskName -TaskPath '\' -ErrorAction SilentlyContinue | Out-Null
    Start-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue
  }
}
exit $exitCode
