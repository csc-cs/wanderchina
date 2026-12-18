@echo off
docker run --rm ^
  -v "C:\Users\16439\wanderchina\backend:/build" ^
  -v maven-repo:/root/.m2 ^
  -w /build ^
  maven:3.9-eclipse-temurin-17 ^
  mvn -B -e -ntp -DskipTests package
