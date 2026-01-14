# Multi-stage build for optimized production image
FROM node:24-alpine AS dependencies

# Build argument for DATABASE_URL (used only for prisma generate during build), Passed from docker-compose.yml
ARG DATABASE_URL_BUILD

# Install pnpm globally
RUN npm install -g pnpm@8.14.1 && \
    apk add --no-cache libc6-compat openssl

WORKDIR /app

# Copy pnpm files
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Note: DATABASE_URL is not needed for prisma generate, but prisma.config.ts requires it
RUN pnpm install --frozen-lockfile && \
    DATABASE_URL="${DATABASE_URL_BUILD}" pnpm exec prisma generate

# Build stage
FROM node:24-alpine AS build

# Install pnpm globally
RUN npm install -g pnpm@8.14.1

WORKDIR /app

# Copy dependencies and generated Prisma client
COPY --from=dependencies /app/node_modules ./node_modules
COPY --from=dependencies /app/prisma ./prisma
COPY --from=dependencies /app/prisma.config.ts ./

# Copy source code
COPY . .

# Build the application
RUN pnpm run build

# Production stage
FROM node:24-alpine AS production

# Build argument for DATABASE_URL (used only for prisma generate during build) Passed from docker-compose.yml
ARG DATABASE_URL_BUILD

# Install pnpm globally
RUN npm install -g pnpm@8.14.1

# Install system dependencies for Prisma
RUN apk add --no-cache libc6-compat openssl curl

WORKDIR /app

# Create non-root user early
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nestjs -u 1001

# Copy pnpm files
COPY package.json pnpm-lock.yaml ./
COPY prisma ./prisma/
COPY prisma.config.ts ./

# Note: DATABASE_URL is not needed for prisma generate, but prisma.config.ts requires it
RUN pnpm install --frozen-lockfile --prod --ignore-scripts && \
    pnpm add prisma@^7.0.1 --save-dev && \
    DATABASE_URL="${DATABASE_URL_BUILD}" pnpm exec prisma generate && \
    pnpm store prune

# Create uploads directory with proper permissions before copying files
RUN mkdir -p /app/uploads && \
    chown -R nestjs:nodejs /app/uploads && \
    chmod -R 775 /app/uploads

# Copy built application from build stage and set ownership
COPY --from=build --chown=nestjs:nodejs /app/dist ./dist

# Ensure all app files have correct ownership
RUN chown -R nestjs:nodejs /app

# Switch to non-root user
USER nestjs

# Expose the port
EXPOSE 5588

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD curl -f http://localhost:5588/api/v1/rag/health || exit 1

# Start the application
CMD ["node", "dist/src/main.js"]