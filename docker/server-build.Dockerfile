# ============================================================
#  可选：从源码完整构建后端镜像（多阶段 Maven 构建）
#  适用于没有本地预先构建 jar 的机器 / 需要完全可复现的场景。
#  速度较慢（首次需下载约 700MB Maven 依赖），日常请用 server.Dockerfile。
#
#  构建（项目根目录执行）：
#     docker build -f docker/server-build.Dockerfile -t care-community/server:1.0.0 .
# ============================================================

# ---------- 阶段一：Maven 构建 ----------
FROM maven:3.9-eclipse-temurin-17 AS builder

# 使用阿里云 Maven 镜像加速依赖下载
COPY docker/maven-settings.xml /root/.m2/settings.xml

WORKDIR /build
COPY server/ /build/

RUN --mount=type=cache,target=/root/.m2/repository \
    mvn -B -q -DskipTests clean package

# ---------- 阶段二：运行时 ----------
FROM amazoncorretto:17-alpine

ENV TZ=Asia/Shanghai \
    LANG=C.UTF-8 \
    SERVICE_JAR=care-gateway.jar \
    JAVA_OPTS="-XX:+UseSerialGC -Xss512k -Xmx256m -XX:MaxMetaspaceSize=160m -Duser.timezone=Asia/Shanghai -Dfile.encoding=UTF-8"

RUN (apk add --no-cache tzdata >/dev/null 2>&1 || true) \
    && (ln -snf /usr/share/zoneinfo/$TZ /etc/localtime 2>/dev/null || true) \
    && echo "$TZ" > /etc/timezone \
    && mkdir -p /app/upload

WORKDIR /app

COPY --from=builder /build/care-gateway/target/care-gateway-1.0.0-SNAPSHOT.jar                             /app/care-gateway.jar
COPY --from=builder /build/care-user-service/target/care-user-service-1.0.0-SNAPSHOT.jar                   /app/care-user-service.jar
COPY --from=builder /build/care-provider-service/target/care-provider-service-1.0.0-SNAPSHOT.jar           /app/care-provider-service.jar
COPY --from=builder /build/care-service-product-service/target/care-service-product-service-1.0.0-SNAPSHOT.jar /app/care-service-product-service.jar
COPY --from=builder /build/care-order-service/target/care-order-service-1.0.0-SNAPSHOT.jar                 /app/care-order-service.jar
COPY --from=builder /build/care-health-service/target/care-health-service-1.0.0-SNAPSHOT.jar               /app/care-health-service.jar
COPY --from=builder /build/care-evaluation-service/target/care-evaluation-service-1.0.0-SNAPSHOT.jar       /app/care-evaluation-service.jar
COPY --from=builder /build/care-notice-service/target/care-notice-service-1.0.0-SNAPSHOT.jar               /app/care-notice-service.jar

VOLUME ["/app/upload"]

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/$SERVICE_JAR"]
