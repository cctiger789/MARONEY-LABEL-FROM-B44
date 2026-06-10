# ==========================================================
# GROK AUTOPILOT DAEMON v3 - BULLETPROOF VERSION
# MARONEY-LABEL-FROM-B44
# Runs forever. Audits forever. Improves forever.
# ==========================================================

$ErrorActionPreference = "Stop"
$SleepMinutes = 10

trap {
    Write-Host "Global error trapped: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Continuing to next cycle..." -ForegroundColor Yellow
    continue
}

Write-Host "=== GROK AUTOPILOT DAEMON v3 STARTED ===" -ForegroundColor Cyan
Write-Host "Repo: MARONEY-LABEL-FROM-B44 | Fully autonomous nonstop mode" -ForegroundColor Yellow
Write-Host "Press Ctrl+C to stop the daemon." -ForegroundColor DarkGray

# Ensure we are running from the repo root (important when launched via Start-Process or different CWD)
$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
if ($repoRoot -and (Test-Path (Join-Path $repoRoot ".git"))) {
    Set-Location $repoRoot
} elseif (!(Test-Path ".git")) {
    # Fallback: try the known workspace
    if (Test-Path "C:\MARONEY-LABEL-FROM-B44-main\.git") { Set-Location "C:\MARONEY-LABEL-FROM-B44-main" }
}

while ($true) {
    $cycleStart = Get-Date
    Write-Host ""
    Write-Host "================================================================" -ForegroundColor Magenta
    Write-Host "NEW AUTOPILOT CYCLE - $($cycleStart.ToString('yyyy-MM-dd HH:mm:ss'))" -ForegroundColor Magenta
    Write-Host "================================================================" -ForegroundColor Magenta

    try {
        # Ensure we are in a git repo
        if (!(Test-Path ".git")) {
            Write-Host "ERROR: Not inside a Git repository. Exiting." -ForegroundColor Red
            exit 1
        }

        # Get current branch
        $currentBranch = git rev-parse --abbrev-ref HEAD
        Write-Host "Current branch: $currentBranch" -ForegroundColor Cyan

        # Pull latest changes - protect against git stdout/stderr + non-zero exits under Stop preference
        Write-Host "Pulling latest changes..." -ForegroundColor Cyan
        $oldEap = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        & git fetch origin 2>&1 | Out-Null
        & git pull origin $currentBranch --ff-only 2>&1 | Out-Null
        $ErrorActionPreference = $oldEap
        if ($LASTEXITCODE -ne 0) {
            Write-Host "(git pull note: exit code was $LASTEXITCODE - continuing anyway)" -ForegroundColor DarkGray
        }

        # Objective string
        $objective = "Perform a deep autonomous audit and continuous improvement pass on the MARONEY-LABEL-FROM-B44 repository. Focus areas (prioritize high impact): Fix all bugs and broken functionality. Modernize architecture and code quality. Greatly improve PDF generation (layout, speed, reliability, styling). Enhance VIN decoding accuracy and edge cases. Improve pricing logic, validation, and business rules. Add or improve tests, error handling, and logging. Enhance documentation and developer experience. Optimize performance and user experience. Make the app more robust, professional, and production-ready. Work completely autonomously. Make all changes yourself without asking for confirmation. After changes, verify everything still works. Commit high-quality improvements."

        Write-Host ""
        Write-Host ">>> Starting Grok agent autonomous improvement pass..." -ForegroundColor Yellow

        # Compatible with current Grok Build TUI (no 'build' subcommand).
        # Uses agent + bypassPermissions + high effort for deep autonomous work.
        # Top-level -p/--single + global bypass flags for headless autonomous single-turn run.
        # (The 'agent' subcommand does not accept -p in this version.)
        grok --always-approve --permission-mode bypassPermissions --effort max -p $objective

        Write-Host ""
        Write-Host ">>> Grok agent cycle finished." -ForegroundColor Green

        # Commit any remaining changes (best-effort; auto_push.ps1 targets master and may need update)
        $changes = git status --porcelain
        if ($changes) {
            Write-Host "Changes detected - committing automatically..." -ForegroundColor Green
            git add .
            git commit -m "Grok Autopilot v3: automated deep improvement pass"
            $oldEap2 = $ErrorActionPreference
            $ErrorActionPreference = 'Continue'
            & git push origin $currentBranch 2>&1 | Out-Null
            $ErrorActionPreference = $oldEap2
            Write-Host "Changes pushed (or push may require manual handling if branch protected)." -ForegroundColor Green
        } else {
            Write-Host "No additional changes to commit this cycle." -ForegroundColor DarkGray
        }

    } catch {
        Write-Host ""
        Write-Host "!!! ERROR in this cycle: $($_.Exception.Message)" -ForegroundColor Red
        Write-Host "The daemon will continue to the next cycle." -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "Cycle complete. Sleeping for $SleepMinutes minutes..." -ForegroundColor Cyan
    Start-Sleep -Seconds ($SleepMinutes * 60)
}
