@echo off
rem ==========================================================================
rem  Xuong-Phim.cmd - Mo ung dung Xuong Phim (bam dup file nay)
rem  Tat ung dung: dong cua so den nay. Viec nen dang chay van chay tiep.
rem ==========================================================================
chcp 65001 >nul
cd /d "%~dp0"
title Xuong Phim
where node >nul 2>nul
if errorlevel 1 (
  echo Chua cai Node.js. Tai ban LTS tai https://nodejs.org roi bam dup lai file nay.
  pause
  exit /b 1
)
if not exist ".studio" mkdir ".studio"
node "_workflows\app\server.mjs" --open
if errorlevel 1 pause
