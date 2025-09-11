import { IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateOrgDto {
  @ApiProperty({
    example: 'Acme Corp',
    description: 'Name of the organization',
  })
  @IsString()
  name!: string;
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
    example: 'text-embedding-3-small / llama3.1:latest',
    description: 'Embedding model name and LLM Model',
  })
  @IsString()
  embeddingModel!: string;

  @IsString()
  llmModel!: string;
}

export class SetSystemPromptDto {
  @ApiProperty({
    example: 'You are a helpful AI assistant',
    description: 'System Prompt',
  })
  @IsString()
  systemPrompt!: string;
}
