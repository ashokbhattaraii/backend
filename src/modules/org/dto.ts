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

export class SetFolderDto {
  @ApiProperty({
    example: '1A2B3C4D5E6F',
    description: 'Google Drive folder ID',
  })
  @IsString()
  driveFolderId!: string;
}

export class SetEmbeddingModelDto {
  @ApiProperty({
    example: 'text-embedding-3-small',
    description: 'Embedding model name',
  })
  @IsString()
  embeddingModel!: string;
}
