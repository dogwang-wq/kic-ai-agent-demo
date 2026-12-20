@echo off
rem GPT-6 Codex - KIC local review
setlocal DisableDelayedExpansion
cd /d "%~dp0" || goto fail
if not exist "judge.py" goto fail
if exist "runtime\python.exe" goto bundled
py -3 -I -c "import sys; sys.exit(sys.version_info < (3,9))" >nul 2>&1
if not errorlevel 1 goto installed
echo Python 3.9+ is needed for this source archive. Install Python on the demonstration server.
goto fail
:bundled
if /i not "%~1"=="--records" goto bundled_session
"runtime\python.exe" -I -X utf8 -B -c "import os,sys,runpy;sys.path.append(os.getcwd());runpy.run_path('judge.py',run_name='__main__')" --port 8991 --prompt-key --open --records "%LOCALAPPDATA%\KIC-Review\v61" --inbox "examples\inbox"
goto done
:bundled_session
"runtime\python.exe" -I -X utf8 -B -c "import os,sys,runpy;sys.path.append(os.getcwd());runpy.run_path('judge.py',run_name='__main__')" --port 8991 --prompt-key --open --inbox "examples\inbox"
goto done
:installed
if /i not "%~1"=="--records" goto installed_session
py -3 -X utf8 -B judge.py --port 8991 --prompt-key --open --records "%LOCALAPPDATA%\KIC-Review\v61" --inbox "examples\inbox"
goto done
:installed_session
py -3 -X utf8 -B judge.py --port 8991 --prompt-key --open --inbox "examples\inbox"
:done
if not errorlevel 1 exit /b 0
:fail
echo Extract the entire ZIP to a local folder before starting. Keep this window open during use.
pause
exit /b 1
