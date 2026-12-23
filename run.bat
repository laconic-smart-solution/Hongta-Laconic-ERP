@echo off
setlocal
cd /d "%~dp0"

REM ==========================================
REM Validate project
REM ==========================================
if not exist "pom.xml" (
  echo [ERROR] pom.xml not found. Please run this script from the Hongta-Laconic-ERP root.
  exit /b 1
)

if not exist ".env" (
  echo [ERROR] .env not found.
  echo [INFO] Copy .env.example to .env and fill in the values, then run again.
  exit /b 1
)

REM ==========================================
REM Kill existing process on application port
REM ==========================================
set "APP_PORT=8088"

echo.
echo [INFO] Checking port %APP_PORT%...

for /f "tokens=5" %%a in ('netstat -ano ^| findstr /R /C:":%APP_PORT% .*LISTENING"') do (
  echo [INFO] Port %APP_PORT% is occupied by PID %%a.
  echo [INFO] Killing process %%a...
  taskkill /F /PID %%a >nul 2>&1
)

timeout /t 2 /nobreak >nul

echo [INFO] Port check completed.

REM ==========================================
REM Configure Java
REM ==========================================
if not defined JAVA_HOME (
  if exist "C:\Program Files\Java\jdk-21" (
    set "JAVA_HOME=C:\Program Files\Java\jdk-21"
  ) else if exist "C:\Program Files\Java\jdk-21.0.2" (
    set "JAVA_HOME=C:\Program Files\Java\jdk-21.0.2"
  ) else if exist "C:\Program Files\Eclipse Adoptium\jdk-21*" (
    for /d %%i in ("C:\Program Files\Eclipse Adoptium\jdk-21*") do set "JAVA_HOME=%%i"
  )
)

if defined JAVA_HOME (
  set "PATH=%JAVA_HOME%\bin;%PATH%"
)

REM ==========================================
REM Start Spring Boot
REM ==========================================
if exist "mvnw.cmd" (
  echo [INFO] Starting Hongta Laconic Testing...
  call mvnw.cmd spring-boot:run %*
  exit /b %errorlevel%
)

where mvn >nul 2>&1
if errorlevel 1 (
  if exist "D:\tools\apache-maven-3.9.9\bin\mvn.cmd" (
    set "PATH=D:\tools\apache-maven-3.9.9\bin;%PATH%"
  )
)

where mvn >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Maven not found. Pull the latest dev branch so mvnw.cmd is present, or install Maven.
  exit /b 1
)

echo [INFO] Starting Hongta Laconic Testing...
call mvn spring-boot:run %*
exit /b %errorlevel%