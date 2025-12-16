import { Module } from '@nestjs/common';
import { SlackController } from './slack.controller';
import { SlackService } from './slack.service';
import { WidgetsService } from '../widgets.service';

@Module({
  imports: [],
  controllers: [SlackController],
  providers: [SlackService, WidgetsService],
  exports: [SlackService],
})
export class SlackModule {}
