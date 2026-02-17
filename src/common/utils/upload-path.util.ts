import { rm } from 'fs/promises';
import { join } from 'path';

export const UPLOADS_ROOT = join(process.cwd(), 'uploads');
// Absolute path to the directory to remove
export async function removeUploadDir(dirPath: string): Promise<void> {
  await rm(dirPath, { recursive: true, force: true });
}

export function getOrgImagesDirPath(orgId: string): string {
  return join(UPLOADS_ROOT, orgId, 'images');
}

export function getWorkspaceImagesDirPath(orgId: string, workspaceId: string): string {
  return join(UPLOADS_ROOT, orgId, 'workspaces', workspaceId, 'images');
}

export function getWorkspaceFilesDirPath(orgId: string, workspaceId: string): string {
  return join(UPLOADS_ROOT, orgId, 'workspaces', workspaceId, 'files');
}

export function getOnboardingFilesDirPath(userId: string): string {
  return join(UPLOADS_ROOT, 'onboarding', userId, 'files');
}

export function getOrgRootDirPath(orgId: string): string {
  return join(UPLOADS_ROOT, orgId);
}

export function getWorkspaceRootDirPath(orgId: string, workspaceId: string): string {
  return join(UPLOADS_ROOT, orgId, 'workspaces', workspaceId);
}

// Legacy functions - kept for backward compatibility but directories are now created lazily
export function ensureOrgUploadDir(orgId: string): Promise<string> {
  return Promise.resolve(getOrgImagesDirPath(orgId));
}

export function ensureWorkspaceUploadDir(orgId: string, workspaceId: string): Promise<string> {
  return Promise.resolve(getWorkspaceImagesDirPath(orgId, workspaceId));
}

export async function removeOrgUploadDir(orgId: string): Promise<void> {
  const orgDirPath = getOrgRootDirPath(orgId);
  await removeUploadDir(orgDirPath);
}

export async function removeWorkspaceUploadDir(orgId: string, workspaceId: string): Promise<void> {
  const workspaceDirPath = getWorkspaceRootDirPath(orgId, workspaceId);
  await removeUploadDir(workspaceDirPath);
}
