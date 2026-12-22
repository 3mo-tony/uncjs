@echo off
setlocal EnableExtensions EnableDelayedExpansion

:: Usage:
::   commit-and-push.bat "commit title"
::   commit-and-push.bat "commit title" -d "optional longer description"
::
:: Formats, lints, commits, and pushes. If the current branch is not on the
:: remote yet, publishes it with --set-upstream.

if "%~1"=="" (
    echo Error: Commit message is required as the first argument.
    echo Usage: commit-and-push.bat "commit title" [-d "description"]
    exit /b 1
)

set "MESSAGE=%~1"
set "DESCRIPTION="
if /i "%~2"=="-d" set "DESCRIPTION=%~3"

echo Running "npm run format"...
cmd /c "npm run format" || echo npm run format finished with errors or is not configured — continuing...

echo Running "npm run lint:fix"...
cmd /c "npm run lint:fix" || echo npm run lint:fix finished with errors or is not configured — continuing...

echo Running "git add ."...
git add .
if errorlevel 1 (
    echo Error: "git add ." failed.
    exit /b 1
)

if "%DESCRIPTION%"=="" (
    echo Running git commit...
    git commit -m "%MESSAGE%"
) else (
    echo Running git commit with description...
    git commit -m "%MESSAGE%" -m "%DESCRIPTION%"
)
if errorlevel 1 (
    echo Error: git commit failed. Nothing to commit, or commit was rejected.
    exit /b 1
)

:: Publish branch if it has no upstream; otherwise normal push
git rev-parse --abbrev-ref --symbolic-full-name "@{u}" >nul 2>&1
if errorlevel 1 (
    for /f "delims=" %%b in ('git branch --show-current') do set "BRANCH=%%b"
    echo Branch has no upstream — publishing "!BRANCH!" to origin...
    git push -u origin HEAD
) else (
    echo Running "git push"...
    git push
)
if errorlevel 1 (
    echo Error: git push failed.
    exit /b 1
)

echo All commands executed successfully.
endlocal
