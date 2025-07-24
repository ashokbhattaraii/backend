import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional } from 'class-validator';

export class LoginRequestDto {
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
  totp?: string;
}
