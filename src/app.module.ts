import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { CoreModule } from './core/core.module';
import { PrismaModule } from './prisma/prisma.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { DocumentModule } from './modules/document/document.module';
import { EmbeddingModule } from './modules/embedding/embedding.module';
import { RAGModule } from './modules/rag/rag.module';
import { OrganizationApiKeyModule } from './modules/organization-api-key/organization-api-key.module';
import { AdminDocumentModule } from './modules/admin/document/document.module';
import { AdminEmbeddingModule } from './modules/admin/embedding/embedding.module';
import { OrgModule } from './modules/organization/org.module';
import { InvitationModule } from './modules/invitation/invitation.module';
import { EmailModule } from './services/email/email.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { WidgetsModule } from './modules/widgets/widgets.module';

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
    CoreModule,
    DocumentModule,
    EmailModule,
    EmbeddingModule,
    InvitationModule,
    OrganizationApiKeyModule,
    OrgModule,
    PrismaModule,
    RAGModule,
    WidgetsModule,
    WorkspaceModule,
  ],
})
export class AppModule {}
