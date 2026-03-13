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
import { ApiTags } from '@nestjs/swagger';
import {
  ApiGetOrganizationUsageReport,
  ApiGetUserHistory,
  ApiGetWorkspaceQueryHistory,
} from './query-history.docs';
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

  @Get('workspace/report')
  @ApiGetWorkspaceQueryHistory()
  async getWorkspaceHistory(
    @Headers('x-tenant-id') tenantId?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
  ) {
    if (!tenantId) {
      throw new HttpException('Missing x-tenant-id', HttpStatus.BAD_REQUEST);
    }

    const limit = parseInt(limitStr || '50', 10);
    const offset = parseInt(offsetStr || '0', 10);

    const workspace = await this.prisma.workspace.findUnique({
      where: { slug: tenantId },
      select: { id: true },
    });
    if (!workspace) throw new HttpException('Workspace not found', HttpStatus.BAD_REQUEST);

    return this.queryHistoryService.getQueryHistory(workspace.id, limit, offset);
  }

  @Get('org/:orgId/usage/report')
  @ApiGetOrganizationUsageReport()
  async getOrganizationUsageReport(
    @Param('orgId') orgId: string,
    @Query('userId') userId?: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
    @Query('limit') limitStr?: string,
    @Query('offset') offsetStr?: string,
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

    const limit = parseInt(limitStr || '50', 10);
    const offset = parseInt(offsetStr || '0', 10);

    console.log(
      `Fetching combined usage for org ${orgId} user ${userId ?? 'ALL'} from ${start} to ${end}`,
    );

    // verify organization exists
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) {
      throw new HttpException('Organization not found', HttpStatus.NOT_FOUND);
    }

    // if userId provided, ensure there is query history for that user in this org (with date filters)
    if (userId) {
      const where: {
        orgId: string;
        userId?: string;
        createdAt?: { gte?: Date; lte?: Date };
      } = { orgId, userId };
      if (start || end) {
        where.createdAt = {};
        if (start) where.createdAt.gte = start;
        if (end) where.createdAt.lte = end;
      }
      const userCount = await this.prisma.queryHistory.count({ where });
      if (userCount === 0) {
        throw new HttpException(
          'No query history found for the specified user in this organization',
          HttpStatus.NOT_FOUND,
        );
      }
    }

    return this.queryHistoryService.getOrgUsageCombined(orgId, userId, start, end, limit, offset);
  }
}
