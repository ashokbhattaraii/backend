import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Settings } from '@prisma-client';
import { PrismaService } from '@prisma/prisma.service';
import {
  GetSettingByNameResponse,
  SetSettingsDto,
  SettingName,
  SettingsResponse,
  VALID_SETTING_NAMES,
} from './settings.interface';

@Injectable()
export class AdminSettingsService {
  private readonly logger = new Logger(AdminSettingsService.name);
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Get a specific setting by name from admin settings
   * Gets the first settings record, or throws NotFoundException if none exists
   */
  async getSettingByName(name: string): Promise<GetSettingByNameResponse> {
    if (!VALID_SETTING_NAMES.includes(name as SettingName)) {
      throw new BadRequestException(
        `Invalid setting name: ${name}. Valid names are: ${VALID_SETTING_NAMES.join(', ')}`,
      );
    }

    const settings = await this.prisma.settings.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!settings) {
      throw new NotFoundException('Admin settings not found');
    }

    const settingName = name as SettingName;
    const value = settings[settingName];
    if (value === undefined || value === null) {
      throw new NotFoundException(`Setting '${name}' not found`);
    }

    return {
      name,
      value: String(value),
    };
  }

  /**
   * Create admin settings (initial setup)
   * Creates a new settings record, fails if one already exists
   */
  async createSettings(dto: SetSettingsDto): Promise<SettingsResponse> {
    // Check if settings already exist
    const existing = await this.prisma.settings.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (existing) {
      throw new BadRequestException('Settings already exist. Use PATCH to update.');
    }

    // Validate and prepare create data
    const createData: Partial<Pick<Settings, SettingName>> = {};

    if (dto.systemPrompt !== undefined) {
      if (!dto.systemPrompt || dto.systemPrompt.trim().length === 0) {
        throw new BadRequestException('System prompt cannot be empty');
      }
      createData.systemPrompt = dto.systemPrompt.trim();
    }

    if (dto.workspacePrompt !== undefined) {
      if (!dto.workspacePrompt || dto.workspacePrompt.trim().length === 0) {
        throw new BadRequestException('Workspace prompt cannot be empty');
      }
      createData.workspacePrompt = dto.workspacePrompt.trim();
    }

    const settings = await this.prisma.settings.create({
      data: createData as Settings,
    });

    this.logger.log('Admin settings created');
    return settings;
  }

  /**
   * Update admin settings (partial update)
   * Updates existing settings, or creates if none exist (upsert)
   * Accepts a partial settings object, e.g. { systemPrompt: '...' }
   */
  async updateSettings(dto: SetSettingsDto): Promise<SettingsResponse> {
    // Validate that at least one field is provided
    const hasFields = Object.keys(dto).some((key) => {
      const value = dto[key as keyof SetSettingsDto];
      return value !== undefined && value !== null;
    });

    if (!hasFields) {
      throw new BadRequestException('At least one setting field must be provided');
    }

    // Validate and trim string values
    const updateData: Partial<Pick<Settings, SettingName>> = {};

    if (dto.systemPrompt !== undefined) {
      if (!dto.systemPrompt || dto.systemPrompt.trim().length === 0) {
        throw new BadRequestException('System prompt cannot be empty');
      }
      updateData.systemPrompt = dto.systemPrompt.trim();
    }

    if (dto.workspacePrompt !== undefined) {
      if (!dto.workspacePrompt || dto.workspacePrompt.trim().length === 0) {
        throw new BadRequestException('Workspace prompt cannot be empty');
      }
      updateData.workspacePrompt = dto.workspacePrompt.trim();
    }

    let settings = await this.prisma.settings.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (settings) {
      settings = await this.prisma.settings.update({
        where: { id: settings.id },
        data: updateData,
      });
    } else {
      settings = await this.prisma.settings.create({
        data: updateData as Settings,
      });
    }

    this.logger.log('Admin settings updated');

    return settings;
  }

  /**
   * Get all admin settings
   * Returns the first settings record, or throws NotFoundException if none exists
   */
  async getSettings(): Promise<SettingsResponse> {
    const settings = await this.prisma.settings.findFirst({
      orderBy: { createdAt: 'asc' },
    });

    if (!settings) {
      throw new NotFoundException('Admin settings not found');
    }

    return settings;
  }
}
