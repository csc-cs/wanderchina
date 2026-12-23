@echo off
chcp 65001 >nul
echo ============================================
echo   WanderChina backend (staging profile)
echo   Port: 8080  |  SMTP: real send (QQ mail)
echo ============================================
echo.

rem ---- 在这里填入你的 QQ 邮箱 SMTP 授权码（16 位，不是登录密码）----
set "APP_MAIL_SMTP_PASSWORD=在这里填你的16位授权码"

set "SPRING_PROFILES_ACTIVE=staging"
set "JWT_SECRET=staging-test-secret-0123456789abcdef0123456789abcdef"
set "SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/wanderchina"
set "SPRING_DATASOURCE_USERNAME=wanderchina"
set "SPRING_DATASOURCE_PASSWORD=wanderchina_dev"
set "SPRING_DATA_REDIS_HOST=localhost"
set "SPRING_DATA_REDIS_PORT=6379"
set "APP_MAIL_SMTP_HOST=smtp.qq.com"
set "APP_MAIL_SMTP_PORT=587"
set "APP_MAIL_SMTP_USERNAME=1643995675@qq.com"
set "APP_MAIL_SMTP_START_TLS=true"
set "APP_MAIL_FROM=1643995675@qq.com"

echo 正在启动后端（8080，staging + QQ SMTP 真发信）...
echo.
"C:\Program Files\Microsoft\jdk-21.0.12.101-hotspot\bin\java.exe" -jar "C:\Users\16439\wanderchina\backend\target\wanderchina-backend-0.1.0-SNAPSHOT.jar" --server.port=8080

echo.
echo Backend process exited (code %errorlevel%). Close this window to finish.
pause
