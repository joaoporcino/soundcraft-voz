@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node.exe >nul 2>&1
if errorlevel 1 (
  echo Instale o Node.js 22.13 ou posterior em https://nodejs.org/
  echo Depois, feche esta janela e abra instalar.cmd de novo.
  pause
  exit /b 1
)
node.exe src\interfaces\instalar.js
set "resultado=%errorlevel%"
if not "%resultado%"=="0" pause
popd
exit /b %resultado%
