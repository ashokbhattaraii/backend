import { IsString, IsDateString } from 'class-validator';

export class TransactionPayloadDto {
  @IsString()
  accountNumber: string;

  @IsString()
  accountingEntry: string;

  @IsDateString()
  fromDate: string;

  @IsDateString()
  toDate: string;
}
