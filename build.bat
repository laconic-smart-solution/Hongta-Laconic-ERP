@echo off
setlocal
cd /d "%~dp0"

REM Builds the API jar and the web frontend. Stops at the first failure.

echo [INFO] Building API...
call "%~dp0mvnw.cmd" -B package -DskipTests
if errorlevel 1 (
  echo [ERROR] API build failed.
  exit /b 1
)

echo [INFO] Building web...
cd web
call yarn install --frozen-lockfile
if errorlevel 1 (
  echo [ERROR] yarn install failed.
  exit /b 1
)
call yarn build
if errorlevel 1 (
  echo [ERROR] Web build failed.
  exit /b 1
)

echo [INFO] Done: target\hongta-api-0.1.0.jar and web\dist
