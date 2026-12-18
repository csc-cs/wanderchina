# Tasks: real-auth-backend-alignment 实施步骤

> **Change**: real-auth-backend-alignment
> **Version**: 1.0.0
> **Last Updated**: 2026-08-25
> **Related**: proposal.md / design.md / [specs/real-auth-backend-alignment/spec.md](specs/real-auth-backend-alignment/spec.md)

---

## 1. exception 构造函数对齐

> **前置**: 已有 `GlobalExceptionHandler` 7 个 `@ExceptionHandler`,回读 MDC traceId。本节只新增构造函数,不改 handler。

- [x] 1.1 `AccountLockedException.java` 新增 `public AccountLockedException(String traceId, long retryAfterSec)`,内部转 int 后调用现有 `(int)` 构造函数
- [x] 1.2 `RateLimitedException.java` 新增 `public RateLimitedException(String scope, long retryAfterMs)`,内部 `Math.max(1L, (retryAfterMs + 999L) / 1000L)` ceil 转秒后调用 `(int)` 构造函数
- [x] 1.3 `EmailNotVerifiedException.java` 新增 `public EmailNotVerifiedException(String traceId)`,直接 `super("Email not verified")`
- [x] 1.4 `VerificationCodeExpiredException.java` 新增 `public VerificationCodeExpiredException(String traceId)`,直接 `super("Verification code expired")`

## 2. AuthData 静态工厂

- [x] 2.1 `AuthData.java` 在 record 内新增 `public static AuthData of(UserVO user, String traceId)`,返回 `new AuthData(user)`

## 3. AuthService import 清理

- [x] 3.1 `AuthService.java` 删除 3 行坏 import:
  ```java
  import com.wanderchina.auth.ratelimit.BucketType;
  import com.wanderchina.auth.ratelimit.RateLimitResult;
  import com.wanderchina.auth.ratelimit.RateLimitService;
  ```
  (`AuthService` 已在 `com.wanderchina.auth.service` 包,以上 3 类同包,无需 import)

## 4. RateLimitService 多 catch 拆分

- [x] 4.1 `RateLimitService.java` 删除 `import org.springframework.data.redis.RedisConnectionFailureException;`
- [x] 4.2 `RateLimitService.java` `catch (RedisConnectionFailureException | DataAccessException ex)` → `catch (DataAccessException ex)`

## 5. Dockerfile builder 基础镜像切换

- [x] 5.1 `backend/Dockerfile` line 7:
  ```diff
  - FROM eclipse-temurin:17-jdk AS builder
  + FROM maven:3.9-eclipse-temurin-17 AS builder
  ```

## 6. AuthService 构造函数 DI 明确

> **发现时间**: §8 启动时,Sprint 报 `BeanInstantiationException: No default constructor found`。原因是 `AuthService` 有 2 个构造函数(5-arg public + 6-arg package-private test-only),Spring 不知道选哪个。

- [x] 6.1 `AuthService.java` 给 5-arg 生产构造函数加 `@Autowired`,Spring 跳过 6-arg test-only 构造函数

## 7. UserRepository 悲观锁 JPQL 显式声明

> **发现时间**: §6 修完后重启,Spring Data 抛 `PropertyReferenceException: No property 'forUpdate' found for type 'String'`。原因是 `findByEmailForUpdate` 方法名被当派生查询解析。

- [x] 7.1 `UserRepository.java` 给 `findByEmailForUpdate` 加 `@Query("SELECT u FROM User u WHERE LOWER(u.email) = LOWER(?1)")`,让 `@Lock` 生效

## 8. AuthApplication 配置属性扫描

> **发现时间**: §7 修完后重启,Spring 抛 `NoSuchBeanDefinitionException: MailProperties`。原因是多个 `@ConfigurationProperties` 类(MailProperties / JwtProperties / RateLimitProperties)未通过 `@EnableConfigurationProperties` 或 `@ConfigurationPropertiesScan` 注册。

- [x] 8.1 `AuthApplication.java` 加 `@ConfigurationPropertiesScan`,让包内所有 `@ConfigurationProperties` 类自动成为 Spring bean

## 9. Windows 本地构建脚本

> **非阻塞**:仅用于本地 Windows + Docker 但无 mvn 的场景。CI / 后续 change 走 Dockerfile 即可。

- [x] 9.1 `backend/build-jar.bat`(已就位)

## 10. Redis Lettuce 连接池依赖

> **发现时间**: §9 编译通过后启动,Spring 抛 `ClassNotFoundException: org.apache.commons.pool2.impl.GenericObjectPoolConfig`。原因是 `application.yml` 启用了 `spring.data.redis.lettuce.pool.*`,但 `pom.xml` 没有 `commons-pool2` 运行时依赖。

- [ ] 10.1 `pom.xml` 在 `<dependencies>` 内(与 `spring-boot-starter-data-redis` 同区域)新增:
  ```xml
  <dependency>
      <groupId>org.apache.commons</groupId>
      <artifactId>commons-pool2</artifactId>
  </dependency>
  ```
  版本由 Spring Boot BOM 管理,无需显式 `<version>`

## 11. UserStatus Enum 小写对齐 V1 CHECK 约束

> **发现时间**: §10 依赖补完后启动,Spring 启动成功(🎉),demo seeder 触发 INSERT,但 PG 拒绝:`new row for relation "users" violates check constraint "users_status_check"`。failing row 中 status 写入值为 `ACTIVE`(大写),而 `V1__create_users.sql` line 15 CHECK 约束是 `('active','locked','deleted','email_unverified')`(小写)。
>
> **决策**:DB schema 是 source of truth(spec §6.1 已定下小写),改 Java enum 名为小写对齐。Java enum SCREAMING_SNAKE 命名规范让步于 spec 契约。

- [ ] 11.1 `UserStatus.java` 把常量名改为小写:
  ```java
  public enum UserStatus {
      active,
      locked,
      deleted,
      email_unverified
  }
  ```
- [ ] 11.2 `User.java` 中 10 处 `UserStatus.X` 引用 → `UserStatus.x`(replace_all)
- [ ] 11.3 `AuthService.java` 中 9 处 `UserStatus.X` 引用 → `UserStatus.x`(replace_all)
- [ ] 11.4 grep 验证 `UserStatus\.[A-Z]` 0 结果

## 12. MeController 参数顺序 + Docker Redis 环境变量

> **发现时间**: §11 完成后启动容器并跑 `curl /api/auth/me`,得到 body `{"code":401,"message":"Unauthorized","data":null,"traceId":"malformed principal"}`(traceId 字段错);同时 `/actuator/health` 返 503(`{"status":"DOWN"}`),logs 显示 `Unable to connect to localhost/<unresolved>:6379`。

### 12a. MeController UnauthorizedException 参数顺序

`MeController.java:39,46` 调用 `new UnauthorizedException("...", currentTraceId())`,但 `UnauthorizedException` 构造函数签名是 `(String traceId, String context)` —— 参数顺序颠倒,导致 traceId 字段被错误地填成 context 字符串。

- [ ] 12.1 `MeController.java:39` 改为 `throw new UnauthorizedException(currentTraceId(), "no auth context");`
- [ ] 12.2 `MeController.java:46` 改为 `throw new UnauthorizedException(currentTraceId(), "malformed principal");`

### 12b. Docker Compose Redis 环境变量名

Spring Boot 3.x 把 `spring.redis.*` 重命名为 `spring.data.redis.*`(breaking change),因此 `docker-compose.yml` 中的 `SPRING_REDIS_HOST` / `SPRING_REDIS_PORT` 环境变量不再被识别,Lettuce 默认连 `localhost:6379`。

- [ ] 12.3 `docker-compose.yml:57-58` 改为:
  ```yaml
  SPRING_DATA_REDIS_HOST: redis
  SPRING_DATA_REDIS_PORT: 6379
  ```

## 13. Prod Profile Cookie Secure Override + CORS Exposed Headers

> **发现时间**: §12 完成后启动并跑 register smoke + 401/health 字节级验证,基于 [real-auth-backend spec §R9-S2 (Cookie Secure)](../../real-auth-backend/specs/real-auth-backend/spec.md) 与 [`auth-frontend-prod/spec.md` 决策 8 CORS](https://github.com/) 做契约交叉审查,发现 2 个部署期安全配置漂移:
>
> 1. `application.yml` base `app.jwt.cookie.secure: ${COOKIE_SECURE:false}`,prod profile(第 142-153 行)未 override → prod 部署忘设 env var 时 Cookie Secure=false,MITM 可窃 token
> 2. `SecurityConfig.java` `corsConfigurationSource()` 配置 `setAllowedHeaders(...)` 但缺 `setExposedHeaders(...)` → 跨域时浏览器不暴露 `Retry-After` 给 JS,前端无法做 423/429 倒计时 UI

### 13a. Prod Profile Override `app.jwt.cookie.secure=true`

- [ ] 13.1 `application.yml` prod profile(第 142-153 行)在 `app:` 段加:
  ```yaml
  app:
    jwt:
      cookie:
        secure: ${COOKIE_SECURE:true}    # 默认 true,允许 K8s Secret 显式 false for staging 测试
  ```
- [ ] 13.2 (可选) `docker-compose.yml` 加注释提醒:prod 部署必须设 `COOKIE_SECURE=true`(默认已 true,无需操作)

### 13b. CORS Expose `Retry-After` Header

- [ ] 13.3 `SecurityConfig.java` `corsConfigurationSource()` 在 `cfg.setAllowedHeaders(...)` 之后加一行:
  ```java
  cfg.setExposedHeaders(List.of("Retry-After"));
  ```
- [ ] 13.4 (可选) `application.yml` base `app.cors.allowed-headers` 加 `Retry-After` 注释(仅记录,实际由 `SecurityConfig` 硬编码)

## 14. 编译验证

- [x] 14.1 Windows 本地跑 `backend/build-jar.bat`,输出 `BUILD SUCCESS`
- [x] 14.2 Linux/CI 环境跑 `docker build -t wanderchina-backend .`,输出 `Successfully built`
- [x] 14.3 检查业务代码无新增警告(`mvn -B -e -ntp -DskipTests compile 2>&1 | grep -E "WARN.*backend"` 应无业务代码警告)

## 15. 启动 + smoke test

- [ ] 15.1 `docker compose --profile backend up -d --build` 启动,看到 `wanderchina-backend` 容器 `Up (healthy)`
- [ ] 15.2 `curl -i http://localhost:8080/actuator/health` 返 200 + `{"status":"UP"}`
- [ ] 15.3 `curl -i http://localhost:8080/api/auth/me` 返 401 + 字节级一致 body:
  ```json
  {"code":401,"message":"Unauthorized","data":null,"traceId":"<uuid>"}
  ```
- [ ] 15.4 `curl -X POST http://localhost:8080/api/auth/register -H "Content-Type: application/json" -d '{"email":"smoke@test.com","password":"Smoke1234"}'` 返 200,后端 console 出现 `[MAIL] to=smoke@test.com ...`
- [ ] 15.5 数据库验证:`docker exec wanderchina-postgres psql -U wanderchina -d wanderchina -c "SELECT email, status FROM users;"` 应返回刚插入的行,status=`email_unverified`

## 16. e2e 解锁(移交 auth-frontend-prod change)

- [ ] 16.1 前端 `npm run dev` 已运行(http://localhost:3000)
- [ ] 16.2 浏览器访问 `/register`,提交 `test+1@wanderchina.com` / `ValidPass1`,后端 console 出现验证码
- [ ] 16.3 浏览器访问 `/verify-email`,输入 6 位码,跳转 `/login?verified=1`
- [ ] 16.4 浏览器访问 `/login`,登录成功,Header 显示用户头像
- [ ] 16.5 F12 → Application → Cookies,看到 `accessToken` httpOnly cookie,值匹配后端 `users.id` 对应的 JWT
- [ ] 16.6 F5 刷新,登录态保持

## 17. 归档

- [ ] 17.1 `openspec validate real-auth-backend-alignment --strict` 通过
- [ ] 17.2 e2e 全绿后,`openspec archive real-auth-backend-alignment --yes`
- [ ] 17.3 `openspec archive auth-frontend-prod --yes`(同步归档前端 change)

---

## 工作量估算

| 阶段 | 估算 | 备注 |
|---|---|---|
| 1-2. exception + AuthData | 0.05 人天 | 纯加构造函数,无业务逻辑 |
| 3-4. import + catch | 0.02 人天 | 几行删除/改写 |
| 5. Dockerfile | 0.01 人天 | 1 行改动 |
| 6. AuthService DI | 0.01 人天 | 1 个 annotation |
| 7. UserRepository JPQL | 0.01 人天 | 加 @Query + @Lock |
| 8. @ConfigurationPropertiesScan | 0.01 人天 | 1 个 annotation |
| 9. build-jar.bat | 0.02 人天 | 可选脚本 |
| 10. Lettuce pool 依赖 | 0.01 人天 | pom.xml 加 1 个 dependency |
| 11. UserStatus enum 小写 | 0.02 人天 | 1 文件 enum + replace_all 19 处 |
| 12. MeController 参数顺序 + Redis env | 0.03 人天 | 2 行 swap + 2 个 env var |
| 13. prod Secure + CORS expose | 0.02 人天 | 3 行 YAML + 1 行 Java |
| 14. 编译验证 | 0.05 人天 | docker pull maven 镜像 + 依赖下载 ~5 min |
| 15. 启动 + smoke | 0.05 人天 | docker compose 起 + curl 5 个命令 |
| 16. e2e | 0.10 人天 | 浏览器手测 6 步 |
| 17. 归档 | 0.01 人天 | 2 个 archive 命令 |
| **合计** | **~0.38 人天** | |

---

**版本**: 1.0.0
**最后更新**: 2026-08-25
**关联**: proposal.md / design.md / [specs/real-auth-backend-alignment/spec.md](specs/real-auth-backend-alignment/spec.md)
