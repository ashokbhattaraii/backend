import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { CoreModule } from './core/core.module';
import { PrismaModule } from './prisma/prisma.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { DocumentModule } from './modules/document/document.module';
import { EmbeddingModule } from './modules/embedding/embedding.module';
import { RAGModule } from './modules/rag/rag.module';
import { WorkspaceApiKeyModule } from './modules/workspace-api-key/workspace-api-key.module';
import { AdminDocumentModule } from './modules/admin/document/document.module';
import { AdminEmbeddingModule } from './modules/admin/embedding/embedding.module';
import { OrgModule } from './modules/organization/org.module';
import { InvitationModule } from './modules/invitation/invitation.module';
import { EmailModule } from './services/email/email.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { WidgetsModule } from './modules/widgets/widgets.module';
import { McpServerModule } from '@modules/mcp-server/mcp-server.module';
import { McpToolModule } from '@modules/mcp-tool/mcp-tool.module';
import { AdminSettingsModule } from '@modules/admin/settings/settings.module';
import { WebDocumentModule } from '@modules/web-documents/web-document.module';
import { WorkspaceMcpServerModule } from '@modules/workspace-mcp-server/workspace-mcpserver-module';
import { WorkspaceMcpToolModule } from '@modules/workspace-mcp-tools/workspace-mcptool.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env`,
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: parseInt(process.env.JWT_DURATION!) },
    }),
    EventEmitterModule.forRoot(),
    AdminDocumentModule,
    AdminEmbeddingModule,
    AdminSettingsModule,
    CoreModule,
    DocumentModule,
    EmailModule,
    EmbeddingModule,
    InvitationModule,
    WorkspaceApiKeyModule,
    OrgModule,
    PrismaModule,
    RAGModule,
    WidgetsModule,
    WorkspaceModule,
    McpServerModule,
    McpToolModule,
    WebDocumentModule,
    WorkspaceMcpServerModule,
    WorkspaceMcpToolModule,
  ],
})
export class AppModule {}
