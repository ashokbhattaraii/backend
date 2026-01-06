import { McpServer, Prisma } from '@prisma-client';

export type McpServerResponse = Omit<McpServer, 'authentication'>;

export const MCP_SERVER_PUBLIC_SELECT = {
  id: true,
  name: true,
  url: true,
  sectorName: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.McpServerSelect;
