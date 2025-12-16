import { Module } from '@nestjs/common';
import { SlackModule } from './slack/slack.module';
import { WidgetsService } from './widgets.service';

@Module({
  imports: [SlackModule],
  providers: [WidgetsService],
  exports: [SlackModule, WidgetsService],
})
export class WidgetsModule {}
