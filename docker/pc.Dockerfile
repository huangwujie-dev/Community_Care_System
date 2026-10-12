# ============================================================
#  社区智慧养老服务平台 —— PC 管理后台镜像
#  阶段一：Node 构建 Vue3 + Vite 产物
#  阶段二：Nginx 托管静态资源，并把 /api 反向代理到网关
#
#  构建（项目根目录执行）：
#     docker build -f docker/pc.Dockerfile -t care-community/pc:1.0.0 .
# ============================================================

# ---------- 阶段一：构建前端 ----------
FROM node:20-alpine AS builder

WORKDIR /app

# 使用国内 npm 镜像加速
RUN npm config set registry https://registry.npmmirror.com

COPY pc/package.json pc/package-lock.json ./
RUN npm install --no-audit --no-fund

COPY pc/ ./
RUN npm run build

# ---------- 阶段二：Nginx 运行 ----------
FROM nginx:1.27-alpine

ENV TZ=Asia/Shanghai

RUN rm -f /etc/nginx/conf.d/default.conf

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
