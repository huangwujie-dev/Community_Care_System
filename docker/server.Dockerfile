# ============================================================
#  社区智慧养老服务平台 —— 后端运行时镜像
#  一个镜像内含全部 8 个可执行 jar（网关 + 7 个微服务），
#  由 compose 通过 SERVICE_JAR 环境变量决定各容器启动哪一个。
#
#  基础镜像：amazoncorretto:17-alpine（OpenJDK 17，体积小）
#  如需换成 eclipse-temurin:17-jre-jammy，改下面的 FROM 即可
#  （届时可去掉 apk add tzdata 一行，jammy 自带 tzdata）。
#
#  构建（项目根目录执行）：
#     docker build -f docker/server.Dockerfile -t care-community/server:1.0.0 .
#
#  前置：server 各模块需已用 Maven 构建出 target/*.jar
#        （在 server 目录执行： mvn -DskipTests package）
# ============================================================
FROM amazoncorretto:17-alpine

LABEL org.opencontainers.image.title="care-community-server" \
      org.opencontainers.image.description="社区智慧养老服务平台后端（网关 + 7 个微服务）" \
      org.opencontainers.image.version="1.0.0"

ENV TZ=Asia/Shanghai \
    LANG=C.UTF-8 \
    SERVICE_JAR=care-gateway.jar \
    JAVA_OPTS="-XX:+UseSerialGC -Xss512k -Xmx256m -XX:MaxMetaspaceSize=160m -Duser.timezone=Asia/Shanghai -Dfile.encoding=UTF-8"

# alpine 默认不带时区库：尽力安装 tzdata；失败也不影响（JVM 已用 -Duser.timezone 兜底）
RUN (apk add --no-cache tzdata >/dev/null 2>&1 || true) \
    && (ln -snf /usr/share/zoneinfo/$TZ /etc/localtime 2>/dev/null || true) \
    && echo "$TZ" > /etc/timezone \
    && mkdir -p /app/upload

WORKDIR /app

# ---- 8 个可执行 jar ----
COPY server/care-gateway/target/care-gateway-1.0.0-SNAPSHOT.jar                             /app/care-gateway.jar
COPY server/care-user-service/target/care-user-service-1.0.0-SNAPSHOT.jar                   /app/care-user-service.jar
COPY server/care-provider-service/target/care-provider-service-1.0.0-SNAPSHOT.jar           /app/care-provider-service.jar
COPY server/care-service-product-service/target/care-service-product-service-1.0.0-SNAPSHOT.jar /app/care-service-product-service.jar
COPY server/care-order-service/target/care-order-service-1.0.0-SNAPSHOT.jar                 /app/care-order-service.jar
COPY server/care-health-service/target/care-health-service-1.0.0-SNAPSHOT.jar               /app/care-health-service.jar
COPY server/care-evaluation-service/target/care-evaluation-service-1.0.0-SNAPSHOT.jar       /app/care-evaluation-service.jar
COPY server/care-notice-service/target/care-notice-service-1.0.0-SNAPSHOT.jar               /app/care-notice-service.jar

# 上传目录：compose 中挂载宿主 ./upload，实现头像/服务照片持久化
VOLUME ["/app/upload"]

ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar /app/$SERVICE_JAR"]
