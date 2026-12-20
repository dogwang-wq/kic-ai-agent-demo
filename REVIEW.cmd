@echo off
rem GPT-6 Codex - KIC archived public examples
setlocal DisableDelayedExpansion
cd /d "%~dp0" || goto fail
if not exist "demo/recorded.py" goto fail
if exist "runtime\python.exe" goto bundled
py -3 -I -c "import sys; sys.exit(sys.version_info < (3,9))" >nul 2>&1
if not errorlevel 1 goto installed
echo Python 3.9+ is needed for this source archive. Install Python on the demonstration server.
goto fail
:bundled
"runtime\python.exe" -I -X utf8 -B -c "import os,sys,runpy;sys.path.append(os.getcwd());runpy.run_path('demo/recorded.py',run_name='__main__')" --open
goto done
:installed
py -3 -X utf8 -B demo/recorded.py --open
:done
if not errorlevel 1 exit /b 0
:fail
echo Extract the entire ZIP to a local folder before starting. Keep this window open during use.
pause
exit /b 1
