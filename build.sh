#!/bin/bash

# Build script for creating AMD64 Linux Docker image
# Usage: ./build.sh [tag]
# Example: ./build.sh latest

set -e  # Exit on error

# Default values
IMAGE_NAME="rumsan/chatty-be"
TAG="${1:-latest}"
PLATFORM="linux/amd64"

# Dummy DATABASE_URL for build-time Prisma generation
# This is only used during the build process and is not used at runtime
DATABASE_URL_BUILD="postgresql://dummy:dummy@localhost:5432/dummy"

echo "🐳 Building Docker image: ${IMAGE_NAME}:${TAG}"
echo "📦 Platform: ${PLATFORM}"
echo "🔨 Build started at: $(date)"
echo ""

# Build the Docker image with build arguments
docker buildx build \
  --platform="${PLATFORM}" \
  --no-cache \
  --build-arg DATABASE_URL_BUILD="${DATABASE_URL_BUILD}" \
  -t "${IMAGE_NAME}:${TAG}" \
  --load \
  .

echo ""
echo "✅ Build completed successfully at: $(date)"
echo "🏷️  Image: ${IMAGE_NAME}:${TAG}"
echo ""
echo "📝 Next steps:"
echo "   - Test locally: docker run -p 5588:5588 --env-file .env ${IMAGE_NAME}:${TAG}"
echo "   - Push to registry: docker push ${IMAGE_NAME}:${TAG}"
