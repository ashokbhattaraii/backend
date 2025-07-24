import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HBLAutomationService } from './automations/hbl-automation.service';
import { BankAutomationController } from './bank-automation.controller';
import { CitizenBankAutomationService } from './automations/czbil-automation.service';

import { TransactionFakerModule } from 'src/fake-data/transaction-faker.module';

@Module({
  imports: [ConfigModule, TransactionFakerModule],
  controllers: [BankAutomationController],
  providers: [CitizenBankAutomationService, HBLAutomationService],
})
export class BankAutomationModule {}
