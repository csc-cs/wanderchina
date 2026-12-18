# syntax=docker/dockerfile:1.6
# ────────────────────────────────────────────────────────────────────────────
# WanderChina auth backend — multi-stage build (Maven build + JRE runtime)
# ────────────────────────────────────────────────────────────────────────────

# ── Stage 1: build ──────────────────────────────────────────────────────────
FROM maven:3.9-eclipse-temurin-17 AS builder
WORKDIR /build

# Cache dependencies first
COPY pom.xml .
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -e -ntp dependency:go-offline

# Build the jar
COPY src ./src
RUN --mount=type=cache,target=/root/.m2 \
    mvn -B -e -ntp -DskipTests package

# ── Stage 2: runtime ────────────────────────────────────────────────────────
FROM eclipse-temurin:17-jre
WORKDIR /app

# Non-root user
RUN groupadd --system app && useradd --system --gid app app
USER app

COPY --from=builder /build/target/*.jar app.jar

EXPOSE 8080

# Graceful shutdown — SIGTERM, JVM exits in ~25s
STOPSIGNAL SIGTERM

ENV JAVA_TOOL_OPTIONS="-XX:+UseContainerSupport -XX:MaxRAMPercentage=75 -Djava.security.egd=file:/dev/./urandom"
ENTRYPOINT ["java", "-jar", "/app/app.jar"]