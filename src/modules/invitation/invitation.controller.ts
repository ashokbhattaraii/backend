import {
  Controller,
  Post,
  Get,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  BadRequestException,
  Query,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InvitationService } from './invitation.service';
import { RolesGuard } from '@common/guards/role.guard';
import { Roles } from '@common/decorators/role.decorator';
import {
  CreateInvitationDto,
  AcceptInvitationDto,
  ResendInvitationDto,
  ListInvitationsDto,
} from './dto';
import {
  ApiCreateInvitation,
  ApiListInvitationsForOrganization,
  ApiAcceptInvitation,
  ApiRevokeInvitation,
  ApiCheckPendingInvitations,
  ApiResendInvitation,
  ApiListInvitations,
} from './invitation.docs';

@ApiTags('Invitations')
@Controller('invitations')
@UseGuards(RolesGuard)
export class InvitationController {
  constructor(private readonly invitationService: InvitationService) {}

  @Post()
  @ApiCreateInvitation()
  async createInvitation(@Body() dto: CreateInvitationDto, @Req() req: { user: { id: string } }) {
    return this.invitationService.createInvitation(dto, req.user.id);
  }

  @Get('organization/:organizationId')
  @ApiListInvitationsForOrganization()
  async listInvitationsForOrganization(
    @Param('organizationId') organizationId: string,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.listInvitations(organizationId, req.user.id);
  }

  @Post('accept')
  @ApiAcceptInvitation()
  async acceptInvitation(@Body() dto: AcceptInvitationDto, @Req() req: { user: { id: string } }) {
    return this.invitationService.acceptInvitation(dto, req.user.id);
  }

  @Delete(':invitationId')
  @ApiRevokeInvitation()
  @Roles('ORG_ADMIN', 'WORKSPACE_ADMIN')
  async revokeInvitation(
    @Param('invitationId') invitationId: string,
    @Req() req: { user: { id: string } },
  ) {
    const dto = { invitationId };
    return this.invitationService.revokeInvitation(dto, req.user.id);
  }

  @Get('check')
  @ApiCheckPendingInvitations()
  async checkPendingInvitations(@Req() req: { user: { email: string } }) {
    if (!req.user?.email) {
      throw new BadRequestException('User email is required');
    }
    return this.invitationService.checkPendingInvitations(req.user.email);
  }

  @Post('resend')
  @ApiResendInvitation()
  @Roles('ORG_ADMIN', 'WORKSPACE_ADMIN')
  async resendInvitation(@Body() dto: ResendInvitationDto, @Req() req: { user: { id: string } }) {
    return this.invitationService.resendInvitation(dto, req.user.id);
  }

  @Get()
  @ApiListInvitations()
  @Roles('ORG_ADMIN')
  async listInvitations(
    @Query() filters: ListInvitationsDto,
    @Req() req: { user: { id: string } },
  ) {
    return this.invitationService.listInvitationsWithFilters(filters, req.user.id);
  }
}
