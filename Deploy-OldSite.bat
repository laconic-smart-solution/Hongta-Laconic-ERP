@echo off
chcp 65001 > nul
title HONGTA Tracker - Deploy Old Site
color 0B

echo.
echo ===============================================
echo   HONGTA Tracker - Deploy Old Site
echo ===============================================
echo.
echo   Email: thanapornxie@gmail.com
echo   Project: hongta-tracker
echo.
echo Press any key to continue...
pause > nul
echo.

echo --- Step 1/4: Check Firebase CLI ---
where firebase 2>nul
if errorlevel 1 (
    color 0C
    echo.
    echo ERROR: Firebase CLI not found!
    echo.
    echo Please run this command first:
    echo   npm install -g firebase-tools
    echo.
    pause
    exit /b 1
)
echo Firebase CLI found.
echo.
pause

echo.
echo --- Step 2/4: Logout current account ---
call firebase logout
echo.
pause

echo.
echo --- Step 3/4: Login with thanapornxie@gmail.com ---
echo.
echo BROWSER WILL OPEN - SELECT: thanapornxie@gmail.com
echo Press Allow on all permissions.
echo.
pause
call firebase login
echo.
pause

echo.
echo --- Step 4/4: Deploy ---
call firebase deploy --only hosting,firestore:rules --project hongta-tracker

echo.
echo ===============================================
echo   DONE!
echo.
echo   Check: https://hongta-tracker.web.app
echo   Press Ctrl+Shift+R to refresh cache
echo ===============================================
echo.
pause
