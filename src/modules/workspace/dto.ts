import { IsNumber, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateWorkspaceDto {
  @ApiProperty({
    example: 'Acme Corp',
    description: 'Name of the organization',
  })
  @IsString()
  name!: string;

  @IsString()
  @IsOptional()
  description!: string;
}

export class AddUserDto {
  @ApiProperty({
    example: 'user@example.com',
    description: 'Email of the user to invite',
  })
  @IsString()
  email!: string;

  @ApiProperty({
    example: 'admin',
    enum: ['owner', 'admin', 'member', 'viewer'],
    description: 'Role to assign',
  })
  @IsString()
  role!: 'owner' | 'admin' | 'member' | 'viewer';
}

export class SetModelDto {
  @ApiProperty({
    example: 'text-embedding-3-small',
    description: 'Embedding model name',
  })
  @IsString()
  embeddingModel!: string;

  @ApiProperty({
    example: 'llama3.1:latest',
    description: 'LLM Model name',
  })
  @IsString()
  llmModel!: string;

  @ApiProperty({
    example: '0.7',
    description: '0.1-1.0',
  })
  @IsNumber()
  temperature!: number;
}

export class SetSystemPromptDto {
  @ApiProperty({
    example: 'You are a helpful AI assistant',
    description: 'System Prompt',
  })
  @IsString()
  systemPrompt!: string;
}
