import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigModule } from '@nestjs/config';
import { CoreModule } from './core/core.module';
import { PrismaModule } from './prisma/prisma.module';
import { WorkspaceModule } from './modules/workspace/workspace.module';
import { DocumentModule } from './modules/document/document.module';
import { EmbeddingModule } from './modules/embedding/embedding.module';
import { RAGModule } from './modules/rag/rag.module';
import { AuthModule } from './modules/auth/auth.module';
import { OrganizationApiKeyModule } from './modules/organization-api-key/organization-api-key.module';
import { AdminDocumentModule } from './modules/admin/document/document.module';
import { AdminEmbeddingModule } from './modules/admin/embedding/embedding.module';
import { OrgModule } from './modules/org/org.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env`,
    }),
    JwtModule.register({
      secret: process.env.JWT_SECRET,
      signOptions: { expiresIn: process.env.JWT_DURATION },
    }),
    OrganizationApiKeyModule,
    AuthModule,
    CoreModule,
    AdminDocumentModule,
    DocumentModule,
    AdminEmbeddingModule,
    EmbeddingModule,
    RAGModule,
    WorkspaceModule,
    OrgModule,
    PrismaModule,
  ],
})
export class AppModule {}
