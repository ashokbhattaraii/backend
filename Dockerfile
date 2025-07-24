# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app

# Install pnpm globally
RUN npm install -g pnpm

# Copy package files first for better caching
COPY package.json pnpm-lock.yaml* ./

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy all source files
COPY . .

# Build the Nest app
RUN pnpm run build

# Stage 2: Production image
FROM node:22-alpine

WORKDIR /app

# Install pnpm again (for production install)
RUN npm install -g pnpm

# Copy only package files for production deps
COPY package.json pnpm-lock.yaml* ./

# Install only production dependencies
RUN pnpm install --prod --frozen-lockfile

# Copy built files from builder
COPY --from=builder /app/dist ./dist

# Default command
CMD ["node", "dist/main"]