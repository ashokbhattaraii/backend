import { Module } from '@nestjs/common';
import { SlackController } from './slack.controller';
import { SlackService } from './slack.service';
import { SlackOAuthService } from './slack-oauth.service';
import { SlackAdminService } from './slack-admin.service';
import { SlackEventsService } from './slack-events.service';
import { SlackApiHelper } from './slack-api.helper';
import { WidgetsService } from '../widgets.service';
import { RAGModule } from '@modules/rag/rag.module';

@Module({
  imports: [RAGModule],
  controllers: [SlackController],
  providers: [
    SlackService,
    SlackOAuthService,
    SlackAdminService,
    SlackEventsService,
    SlackApiHelper,
    WidgetsService,
  ],
  exports: [SlackService],
})
export class SlackModule {}
