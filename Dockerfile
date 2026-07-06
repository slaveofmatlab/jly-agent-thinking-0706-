# ============================================================
# Stage 1: 安装依赖
# ============================================================
FROM dockerhub.tezign.com/tekton/node:22.22.2-bookworm-slim-prisma AS deps
RUN corepack enable && corepack prepare pnpm@10.34.3 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

RUN --mount=type=cache,id=pnpm,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ============================================================
# Stage 2: 构建
# ============================================================
FROM deps AS builder

WORKDIR /app

COPY . .

# TODO: Apollo 启用后取消下面这行的注释
# RUN pnpm bundle:runtime-env-script

# Next.js 构建（standalone 输出）
# 注: drizzle-kit generate 需连接数据库，在 docker build 中不执行
# 迁移文件应提前生成并提交到 drizzle/ 目录
ENV NEXT_TELEMETRY_DISABLED=1
RUN pnpm build

# ============================================================
# Stage 3: 运行时镜像（最小化）
# ============================================================
FROM dockerhub.tezign.com/tekton/node:22.22.2-bookworm-slim-prisma AS runner

# 安装系统依赖（固定层，不随包版本变化重装）
RUN sed -i 's|deb.debian.org|mirrors.aliyun.com|g' /etc/apt/sources.list.d/debian.sources 2>/dev/null || \
    sed -i 's|deb.debian.org|mirrors.aliyun.com|g' /etc/apt/sources.list 2>/dev/null || \
    echo "Using default sources" && \
    apt-get update && apt-get install -y --no-install-recommends \
       fontconfig \
       fonts-noto-cjk \
       curl \
       postgresql-client \
    && fc-cache -fv \
    && rm -rf /var/lib/apt/lists/*

ENV PNPM_HOME=/usr/local/share/pnpm
ENV PATH=$PNPM_HOME:$PATH
ENV NODE_PATH=/usr/local/share/pnpm/global/5/node_modules

RUN corepack enable && corepack prepare pnpm@10.34.3 --activate \
    && pnpm add -g drizzle-kit@0.31.10 pg@8.21.0

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=8080
ENV HOSTNAME=0.0.0.0

# 创建非 root 用户
RUN addgroup --system --gid 1001 nodejs \
    && adduser --system --uid 1001 nextjs

# 复制构建产物
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# 复制运行时脚本
# TODO: Apollo 启用后取消下面这行的注释
# COPY --from=builder --chown=nextjs:nodejs /app/createRuntimeEnv.cjs ./createRuntimeEnv.cjs
COPY --from=builder --chown=nextjs:nodejs /app/drizzle.config.ts ./drizzle.config.ts
COPY --from=builder --chown=nextjs:nodejs /app/sql ./sql

# 复制入口脚本
COPY docker-entrypoint.sh ./docker-entrypoint.sh
RUN chmod +x ./docker-entrypoint.sh

USER nextjs

EXPOSE 8080

ENTRYPOINT ["sh", "./docker-entrypoint.sh"]
