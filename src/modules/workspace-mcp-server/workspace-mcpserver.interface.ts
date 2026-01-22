import { UUID } from 'crypto';

export interface WorkspaceMcpServerPayload {
  mcpServerId: UUID;
  authentication?: Record<string, string>;
}

export interface ToggleWorkspaceMcpServerPayload {
  isActive: boolean;
}

export interface UpdateWorkspaceMcpServerPayload {
  authentication: Record<string, string>;
}
export interface ToggleResponse {
  id: UUID;
  workspaceId: UUID;
  message: string;
}
