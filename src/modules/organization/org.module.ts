import { Module } from '@nestjs/common';
import { OrgController } from './org.controller';
import { OrgService } from './org.service';
import { PrismaModule } from '@prisma/prisma.module';
import { EmbeddingModule } from '@modules/embedding/embedding.module';

@Module({
  imports: [PrismaModule, EmbeddingModule],
  controllers: [OrgController],
  providers: [OrgService],
  exports: [OrgService],
})
export class OrgModule {}
