import {
  Controller,
  Get,
  HttpException,
  HttpStatus,
  Query,
  Headers,
  Req,
  Param,
} from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { ApiQuery, ApiTags } from '@nestjs/swagger';
import { ApiGetOrganizationUsageSummary, ApiGetUserHistory } from './query-history.docs';
import { RolesGuard } from '@common/guards/role.guard';
import { QueryHistoryService } from './query-history.service';
import { PrismaService } from '@prisma/prisma.service';
import { FormattedQueryHistoryItem } from './query-history.service';

@ApiTags('Query History')
@Controller('query-history')
@UseGuards(RolesGuard)
export class QueryHistoryController {
  constructor(
    private readonly queryHistoryService: QueryHistoryService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('user-history')
  @Get()
  @ApiGetUserHistory()
  async getMyHistory(
    @Req()
    req: {
      user?: { id?: string };
    },
    @Headers('x-tenant-id') tenantId?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ): Promise<FormattedQueryHistoryItem[]> {
    if (!tenantId) {
      throw new HttpException('Missing x-tenant-id', HttpStatus.BAD_REQUEST);
    }

    // Extract userId from the verified token
    const userId = req.user?.id;
    console.log('Fetching query history for user:', userId);
    if (!userId) {
      throw new HttpException('Not authenticated', HttpStatus.UNAUTHORIZED);
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
      select: { id: true },
    });
    if (!workspace) throw new HttpException('Workspace not found', HttpStatus.BAD_REQUEST);

    const limit = parseInt(limitStr || '50', 10);
    const offset = parseInt(offsetStr || '0', 10);

    return this.queryHistoryService.getFormattedQueryHistoryByUser(
      workspace.id,
      userId,
      limit,
      offset,
    );
  }

  @Get('org/:orgId/usage/summary')
  @ApiGetOrganizationUsageSummary()
  async getOrganizationUsageSummary(
    @Param('orgId') orgId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    let start: Date | undefined;
    let end: Date | undefined;

    if (startDate) {
      start = new Date(startDate);
      start.setHours(0, 0, 0, 0);
    }

    if (endDate) {
      end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
    }

    return this.queryHistoryService.getQueryStatisticsByOrg(orgId, start, end);
  }
}
