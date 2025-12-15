import { Module } from '@nestjs/common';
import { SlackController } from './slack.controller';
import { SlackService } from './slack.service';
import { SlackTokenStorageService } from './slack-token-storage.service';

@Module({
  imports: [],
  controllers: [SlackController],
  providers: [SlackService, SlackTokenStorageService],
  exports: [SlackService],
})
export class SlackModule {}
