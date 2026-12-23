@echo off
chcp 65001 > nul
title Deploy HONGTA Tracker (เวบเก่า)
color 0B

echo.
echo ===============================================
echo   HONGTA Tracker - Deploy เวบเก่า
echo ===============================================
echo.
echo   Email: thanapornxie@gmail.com
echo   Project: hongta-tracker
echo   URL: https://hongta-tracker.web.app
echo.
echo   ขั้นตอน:
echo     1. Logout บัญชี arisabusinesssystem
echo     2. Login ใหม่ด้วย thanapornxie@gmail.com
echo     3. Deploy เวบเก่า
echo.
pause
echo.

echo [Step 1/3] Logout...
call firebase logout

echo.
echo [Step 2/3] Login เวบเก่า...
echo.
echo   ^>^>^> Browser จะเปิด ^<^<^<
echo   ^>^>^> เลือก: thanapornxie@gmail.com ^<^<^<
echo.
call firebase login

echo.
echo [Step 3/3] Deploy ไป hongta-tracker...
echo.
call firebase deploy --only hosting,firestore:rules --project hongta-tracker

if %errorlevel% equ 0 (
  color 0A
  echo.
  echo ===============================================
  echo   SUCCESS! Deploy เสร็จแล้ว
  echo.
  echo   เปิด: https://hongta-tracker.web.app
  echo   กด Ctrl+Shift+R เพื่อ refresh cache
  echo ===============================================
) else (
  color 0C
  echo.
  echo ===============================================
  echo   FAILED - ดู error ด้านบน
  echo.
  echo   ตรวจสอบ:
  echo    - login ด้วย thanapornxie@gmail.com แล้ว?
  echo    - ตอน login กด Allow ทุกข้อหรือยัง?
  echo ===============================================
)

echo.
pause
