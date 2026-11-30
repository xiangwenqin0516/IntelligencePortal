# 前端 Dockerfile - 多阶段构建
# Stage 1: 用 Node 构建
FROM node:20-alpine AS build
WORKDIR /app

# build arg 允许在 docker compose 覆盖 API 地址
ARG VITE_API_BASE_URL=/api
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# 先装依赖（缓存友好）
COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

# 再复制源码并构建
COPY . .
RUN npm run build

# Stage 2: nginx 服务静态文件
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
    CMD wget -qO- http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
