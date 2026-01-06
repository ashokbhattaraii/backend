export interface WorkspaceApiKey {
  id: string;
  workspaceId: string;
  name: string | null;
  keyHash: string;
  prefix: string;
  isActive: boolean;
  createdAt: Date;
  lastUsedAt: Date | null;
  createdBy: string;
}

export interface CreateWorkspaceApiKeyInput {
  slug: string;
  name?: string;
  createdBy: string;
}

export type CreateWorkspaceApiKeyResult = Omit<WorkspaceApiKey, 'workspaceId' | 'keyHash'> & {
  apiKey: string;
};

export type WorkspaceApiKeyListItem = Pick<
  WorkspaceApiKey,
  'id' | 'name' | 'createdAt' | 'lastUsedAt' | 'createdBy'
> & { apiKey: string };

export interface ValidateWorkspaceApiKeyResult {
  workspaceId: string;
  apiKeyId: string;
  workspace: unknown;
}
