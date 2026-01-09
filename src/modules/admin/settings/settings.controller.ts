import { RolesGuard } from '@common/guards/role.guard';
import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AdminSettingsService } from './settings.service';
import {
  ApiCreateSettings,
  ApiGetSettingByName,
  ApiGetSettings,
  ApiUpdateSettings,
} from './settings.docs';
import { GetSettingByNameResponse, SetSettingsDto, SettingsResponse } from './settings.interface';

@ApiTags('Admin Settings')
@Controller('admin/settings')
@UseGuards(RolesGuard)
export class AdminSettingsController {
  constructor(private readonly settingsService: AdminSettingsService) {}

  @Get()
  @ApiGetSettings()
  getSettings(): Promise<SettingsResponse> {
    return this.settingsService.getSettings();
  }

  @Get(':name')
  @ApiGetSettingByName()
  getSettingByName(@Param('name') name: string): Promise<GetSettingByNameResponse> {
    return this.settingsService.getSettingByName(name);
  }

  @Post()
  @ApiCreateSettings()
  createSettings(@Body() dto: SetSettingsDto): Promise<SettingsResponse> {
    return this.settingsService.createSettings(dto);
  }

  @Patch()
  @ApiUpdateSettings()
  updateSettings(@Body() dto: SetSettingsDto): Promise<SettingsResponse> {
    return this.settingsService.updateSettings(dto);
  }
}
