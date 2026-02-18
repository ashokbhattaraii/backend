# ================================
# Stage 1: Install dependencies
# ================================
FROM node:24-bookworm-slim AS dependencies

# Build argument for DATABASE_URL (used for prisma generate during build)
ARG DATABASE_URL_BUILD

# Install pnpm and OS dependencies needed for native modules
RUN npm install -g pnpm@8.14.1 && \
    apt-get update && apt-get install -y \
    openssl \
    ca-certificates \
    build-essential \
    libcairo2-dev \
    libjpeg-dev \
    libpango1.0-dev \
    libgif-dev \
    librsvg2-dev \
    python3 \
    curl \
    git \
    libgomp1 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy project files for dependencies
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Set DATABASE_URL for Prisma generation
ENV DATABASE_URL=${DATABASE_URL_BUILD}

# Install dependencies and generate Prisma client
RUN pnpm install --frozen-lockfile --ignore-scripts && \
    pnpm exec prisma generate

# ================================
# Stage 2: Build application
# ================================
FROM node:24-bookworm-slim AS build

# Install pnpm globally
RUN npm install -g pnpm@8.14.1

WORKDIR /app

# Copy dependencies and Prisma client from previous stage
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/prisma ./prisma
COPY --from=dependencies /app/prisma.config.ts ./

# Copy application source code
COPY . .

# Build the application
RUN pnpm run build

# ================================
# Stage 3: Production
# ================================
FROM node:24-bookworm-slim AS production

ARG DATABASE_URL_BUILD

# Install pnpm globally and runtime dependencies for sharp & ONNX
RUN npm install -g pnpm@8.14.1 && \
    apt-get update && apt-get install -y \
    openssl \
    curl \
    ca-certificates \
    libgomp1 \
    libcairo2-dev \
    libjpeg-dev \
    libpango1.0-dev \
    libgif-dev \
    librsvg2-dev \
    python3 \
    build-essential \
    git \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Create non-root user
RUN groupadd -g 1001 nodejs && \
    useradd -r -u 1001 -g nodejs nestjs

# Copy package files and Prisma
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Set DATABASE_URL for Prisma generation
ENV DATABASE_URL=${DATABASE_URL_BUILD}

# Install production dependencies and rebuild sharp
RUN pnpm install --frozen-lockfile --prod --ignore-scripts && \
    pnpm rebuild sharp && \
    pnpm add prisma@^7.0.1 --save-dev && \
    pnpm exec prisma generate && \
    pnpm store prune

# Prepare directories with correct permissions
RUN mkdir -p /app/uploads /app/models && \
    chown -R nestjs:nodejs /app && \
    chmod -R 775 /app/uploads /app/models

# Copy built application from build stage and set ownership
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist

# Copy Prisma generated files from build stage for redundancy
COPY --from=build --chown=nestjs:nodejs /app/prisma/generated ./prisma/generated

# Ensure all files have correct ownership
RUN chown -R nestjs:nodejs /app

# Switch to non-root user
USER nestjs

# Expose application port
EXPOSE 5588

# Healthcheck
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:5588/api/v1/rag/health || exit 1

# Start application
CMD ["node", "dist/src/main.js"]
