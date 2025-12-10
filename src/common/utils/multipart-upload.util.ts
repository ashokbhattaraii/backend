import { HttpException, HttpStatus } from '@nestjs/common';
import { createWriteStream } from 'fs';
import { mkdir, rmdir, unlink } from 'fs/promises';
import { extname, join, relative, dirname, resolve, normalize } from 'path';
import slugify from 'slugify';
import { pipeline } from 'stream/promises';
import { FastifyMultipartFile } from '@common/types/multipart';
import { UPLOADS_ROOT } from './upload-path.util';
import { FastifyMultipartOptions } from '@fastify/multipart';

export interface RequestMultipartFileOptions {
  fileRequestFn: (
    options?: FastifyMultipartOptions,
  ) => Promise<FastifyMultipartFile | undefined>;
  maxFileSizeBytes?: number;
}

export interface MultipartValidationOptions {
  file: FastifyMultipartFile | undefined;
  allowedMimeTypes: string[];
  resourceLabel: string;
}

export interface MultipartPersistOptions {
  file: FastifyMultipartFile;
  destinationDir: string; // Absolute path to destination directory
  filenamePrefix?: string;
  sizeLimitLabel: string;
  cleanupEmptyDirOnFailure?: boolean;
}

export async function requestMultipartFile(
  options: RequestMultipartFileOptions,
): Promise<FastifyMultipartFile | undefined> {
  const fastifyOptions: FastifyMultipartOptions = {
    throwFileSizeLimit: true,
  };

  // Only set fileSize limit if provided, otherwise use global limit from main.ts
  if (options.maxFileSizeBytes !== undefined) {
    fastifyOptions.limits = { fileSize: options.maxFileSizeBytes };
  }

  try {
    return await options.fileRequestFn(fastifyOptions);
  } catch (error) {
    // Generic error handling - file size limit error occurs during pipeline, not here
    console.error('Error requesting file', error);
    throw new HttpException(
      'Failed to process file upload.',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
}

export function validateMultipartFile(
  options: MultipartValidationOptions,
): FastifyMultipartFile {
  // Check if file is present
  if (!options.file) {
    throw new HttpException(
      `${options.resourceLabel} file is required.`,
      HttpStatus.BAD_REQUEST,
    );
  }

  // Check if file is of allowed mime types
  if (
    options.allowedMimeTypes.length > 0 &&
    !options.allowedMimeTypes.includes(options.file.mimetype)
  ) {
    throw new HttpException(
      `Unsupported file type. Allowed types: ${options.allowedMimeTypes.join(', ')}`,
      HttpStatus.BAD_REQUEST,
    );
  }

  return options.file;
}

export async function persistMultipartFile(options: MultipartPersistOptions) {
  const originalName =
    options.file.filename || options.file.fieldname || 'file';
  const baseName = originalName.replace(/\.[^/.]+$/, '');
  const safeBase = slugify(baseName, { lower: true, strict: true }) || 'file';
  const extension = resolveExtension(originalName, options.file.mimetype);
  const prefix = options.filenamePrefix ? `${options.filenamePrefix}-` : '';
  const filename = `${prefix}${safeBase}-${Date.now()}${extension}`;
  const absPath = join(options.destinationDir, filename);

  // Derive relative path by computing path relative to UPLOADS_ROOT
  const relativePathFromRoot = relative(UPLOADS_ROOT, options.destinationDir);
  const relativePath = `uploads/${relativePathFromRoot}/${filename}`.replace(
    /\\/g,
    '/',
  );

  // listen for file size limit exceeded
  let sizeLimitExceeded = false;
  options.file.file.on('limit', () => {
    sizeLimitExceeded = true;
  });

  // create destination directory
  await mkdir(options.destinationDir, { recursive: true });

  try {
    await pipeline(options.file.file, createWriteStream(absPath));
  } catch (error) {
    console.error('pipeline error', error);
    // Delete file if it was created
    await unlink(absPath).catch(() => undefined);
    // Clean up empty directory if requested and upload failed
    if (options.cleanupEmptyDirOnFailure) {
      await cleanupEmptyDirectory(options.destinationDir).catch(
        () => undefined,
      );
    }
    throw new HttpException(
      'Failed to upload file.',
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
  }
  // Check if file is too large
  if (sizeLimitExceeded || options.file.file.truncated) {
    console.log('post pipeline sizeLimitExceeded', sizeLimitExceeded);
    await unlink(absPath).catch(() => undefined);

    // Clean up empty directory if requested and upload failed
    if (options.cleanupEmptyDirOnFailure) {
      await cleanupEmptyDirectory(options.destinationDir).catch(
        () => undefined,
      );
    }
    throw new HttpException(
      `File too large. Max ${options.sizeLimitLabel}.`,
      HttpStatus.BAD_REQUEST,
    );
  }

  return {
    relativePath,
    filename,
    originalName,
  };
}

function resolveExtension(originalName: string, mimetype: string) {
  const existing = extname(originalName);
  if (existing) {
    return existing;
  }
  if (mimetype === 'image/png') return '.png';
  if (mimetype === 'image/jpeg' || mimetype === 'image/jpg') return '.jpg';
  if (mimetype === 'image/webp') return '.webp';
  if (mimetype === 'image/svg+xml') return '.svg';
  return '.bin';
}

export async function cleanupEmptyDirectory(dirPath: string): Promise<void> {
  try {
    const { readdir } = await import('fs/promises');

    let currentDir = normalize(resolve(dirPath));
    const uploadsRootNormalized = normalize(resolve(UPLOADS_ROOT));

    // Keep removing empty directories up to but not including UPLOADS_ROOT
    while (currentDir && currentDir !== uploadsRootNormalized) {
      // Safety check: don't go outside uploads directory
      if (!currentDir.startsWith(uploadsRootNormalized)) {
        break;
      }

      try {
        const entries = await readdir(currentDir);
        if (entries.length === 0) {
          await rmdir(currentDir);
          // Move to parent directory
          const parentDir = dirname(currentDir);
          if (parentDir === currentDir) {
            // Reached filesystem root, stop
            break;
          }
          currentDir = normalize(resolve(parentDir));
        } else {
          // Directory has content, stop cleanup
          break;
        }
      } catch {
        // Directory doesn't exist or can't be read, stop cleanup
        break;
      }
    }
  } catch {
    // Ignore errors during cleanup
  }
}
