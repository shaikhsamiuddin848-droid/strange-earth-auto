@echo off
rem Strange Earth Auto: PC sync with the online dashboard (Task Scheduler "StrangeEarthSync", every 10 minutes)
cd /d "%~dp0..\.."
node projects\strange-earth-auto\cloud.mjs sync >> projects\strange-earth-auto\cloud\sync.log 2>&1
