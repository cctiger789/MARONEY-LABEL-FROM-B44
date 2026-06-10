# ==========================================================
# GROK AUTOPILOT DAEMON
# MARONEY-LABEL-FROM-B44
# Runs forever. Audits forever. Improves forever.
# ==========================================================

$ErrorActionPreference = "Stop"

Write-Host "=== GROK AUTOPILOT DAEMON STARTED ===" -ForegroundColor Cyan
Write-Host "This process will continuously audit and improve the repo." -ForegroundColor Yellow

while ($true) {

    Write-Host "`n--- NEW AUTOPILOT CYCLE ---`n" -ForegroundColor Magenta

    # Ensure repo root
    if (!(Test-Path ".git")) {
        Write-Host "ERROR: Not in a Git repo. Exiting." -ForegroundColor Red
        exit 1
    }

    # Sync with remote
    Write-Host "Pulling latest changes..." -ForegroundColor Cyan
    git checkout master
    git pull origin master

    # Run Grok in full autonomous mode
    Write-Host "Running Grok Build CLI autonomously..." -ForegroundColor Yellow

    grok build `
        --autonomous `
        --no-confirm `
        --max-steps 500 `
        --allow-git-push `
        --objective "
Perform a full deep audit and improvement pass on the MARONEY-LABEL-FROM-B44 repository.

Your responsibilities:
- Analyze the entire codebase structure.
- Identify issues, inconsistencies, missing files, unused code, and structural weaknesses.
- Improve architecture, readability, maintainability, and performance.
- Modernize patterns and fix all errors.
- Improve PDF generation, VIN decoding, pricing logic, and validation.
- Add missing tests and improve existing ones.
- Clean up folder structure and enforce consistency.
- Improve environment variable handling and configuration safety.
- Ensure the project builds cleanly with no warnings.
- Generate missing documentation or config files.
- Make all changes automatically without asking for confirmation.

Final goal:
Transform MARONEY-LABEL-FROM-B44 into a clean, stable, production-ready, well-structured, and fully modernized codebase.
"

    # Commit leftover changes
    Write-Host "Checking for uncommitted changes..." -ForegroundColor Cyan
    $changes = git status --porcelain

    if ($changes) {
        Write-Host "Changes detected — committing..." -ForegroundColor Green
        git add .
        git commit -m "Grok Autopilot Daemon: automated improvements"
        git push origin master
    } else {
        Write-Host "No remaining changes to commit." -ForegroundColor DarkGray
    }

    # Sleep before next cycle
    Write-Host "Cycle complete. Sleeping for 10 minutes..." -ForegroundColor Cyan
    Start-Sleep -Seconds 600
}
