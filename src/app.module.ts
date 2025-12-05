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
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

@Module({
  imports: [
    //  ServeStaticModule.forRoot({
    //   // rootPath: join(__dirname, '..', 'uploads'),
    //   rootPath: join(process.cwd(), 'uploads'),
    //   serveRoot: '/assets/',
    //   serveStaticOptions:{
    //     setHeaders: (res) => {
    //       res.setHeader('Access-Control-Allow-Origin', '*');
    //       res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    //     }
    //   }
      
    // }),
    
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
    WorkspaceModule,
  ],
})
export class AppModule {}
