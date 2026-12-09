@echo off
rem Abre SistemaPOS como aplicacion en Microsoft Edge (o Chrome) SIN instalar nada.
rem Los datos se guardan en el perfil del navegador de este usuario de Windows.
set "RUTA=%~dp0www\index.html"
set "URL=file:///%RUTA:\=/%"
start "" msedge --app="%URL%" 2>nul
if errorlevel 1 start "" chrome --app="%URL%"
