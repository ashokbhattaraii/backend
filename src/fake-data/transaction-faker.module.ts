import { Module } from '@nestjs/common';
import { TransactionFakerService } from './transaction-faker.service';

@Module({
  providers: [TransactionFakerService],
  exports: [TransactionFakerService],
})
export class TransactionFakerModule {}
