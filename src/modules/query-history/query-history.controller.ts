import { Controller, Get, HttpException, HttpStatus, Query, Headers, Req } from '@nestjs/common';
import { UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ApiGetUserHistory } from './query-history.docs';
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
}
