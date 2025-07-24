import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsDateString, IsOptional } from 'class-validator';

export class AutomationRequestDto {
  @ApiProperty({
    description: 'Bank account username',
    example: 'custom_user',
  })
  // @IsNotEmpty()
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
  totp?: string;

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
}
