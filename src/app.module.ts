import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';

import { BankModule } from './banks/bank.module';
import { BankAutomationModule } from './bank-automations/bank-automation.module';
import { CoreModule } from './core/core.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: `.env.${process.env.NODE_ENV || 'development'}`,
    }),
    CoreModule,
    BankModule,
    BankAutomationModule,
  ],
})
export class AppModule {}
