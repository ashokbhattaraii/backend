import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsDateString, IsOptional, IsIn } from 'class-validator';

export class TransactionRequestDto {
  @ApiProperty({
    description: 'Bank account number',
    example: '1234567890',
  })
  @IsString()
  accountNumber: string;

  @ApiProperty({
    description: 'Bank account username',
    example: 'custom_user',
  })
  @IsOptional()
  @IsString()
  username?: string;

  @ApiProperty({
    description: 'Bank account password',
    example: 'custom_pass',
  })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiProperty({
    description: 'OTP Code for two-factor authentication',
    example: '123456',
  })
  @IsOptional()
  @IsString()
  totpSecret?: string;

  @ApiProperty({
    description: 'Start date for transaction retrieval (YYYY-MM-DD)',
    example: '2024-01-01',
  })
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @ApiProperty({
    description: 'End date for transaction retrieval (YYYY-MM-DD)',
    example: '2024-01-31',
  })
  @IsOptional()
  @IsDateString()
  toDate?: string;

  @ApiProperty({
    description: 'Transaction Type. Defaults to ALL',
    example: 'ALL | DEBIT | CREDIT',
  })
  @IsOptional()
  @IsIn(['ALL', 'DEBIT', 'CREDIT'], {
    message: 'Transaction type must be ALL, DEBIT, or CREDIT',
  })
  transactionType?: 'ALL' | 'DEBIT' | 'CREDIT';
}
