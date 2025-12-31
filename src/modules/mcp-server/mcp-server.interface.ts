export interface McpServer {
  id: string;
  name: string;
  url: string;
  sectorName?: string | null;
  mcpAuthToken: string | null;
  createdAt: Date;
  updatedAt: Date;
}
export class McpServerDto {
  id: string;
  name: string;
  url: string;
  sectorName?: string | null;
  createdAt: Date;
  updatedAt: Date;
}
