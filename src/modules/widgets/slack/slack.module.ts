import { Module } from '@nestjs/common';
import { SlackController } from './slack.controller';
import { SlackService } from './slack.service';
import { WidgetsService } from '../widgets.service';
import { RAGModule } from '@modules/rag/rag.module';

@Module({
  imports: [RAGModule],
  controllers: [SlackController],
  providers: [SlackService, WidgetsService],
  exports: [SlackService],
})
export class SlackModule {}
