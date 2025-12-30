import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@prisma/prisma.service';
import { Widget, WidgetService } from '@prisma-client';

interface WidgetCredentials {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
}

@Injectable()
export class WidgetsService {
  private readonly logger = new Logger(WidgetsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Create or update a widget for a workspace
   */
  async upsertWidget(
    workspaceId: string,
    service: WidgetService,
    credentials: WidgetCredentials,
    status: boolean = true,
  ): Promise<Widget> {
    try {
      const widget = await this.prisma.widget.upsert({
        where: {
          workspaceId_service: {
            workspaceId,
            service,
          },
        },
        update: {
          credentials,
          status,
          updatedAt: new Date(),
        },
        create: {
          workspaceId,
          service,
          credentials,
          status,
        },
      });

      this.logger.log(
        `Widget ${service} ${widget.status ? 'created' : 'updated'} for workspace ${workspaceId}`,
      );
      return widget;
    } catch (error) {
      this.logger.error(`Failed to upsert widget ${service} for workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Get widget by workspace and service
   */
  async getWidget(workspaceId: string, service: WidgetService): Promise<Widget | null> {
    try {
      return await this.prisma.widget.findUnique({
        where: {
          workspaceId_service: {
            workspaceId,
            service,
          },
        },
      });
    } catch (error) {
      this.logger.error(`Failed to get widget ${service} for workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Get all widgets for a workspace
   */
  async getWidgetsByWorkspace(workspaceId: string): Promise<Widget[]> {
    try {
      return await this.prisma.widget.findMany({
        where: {
          workspaceId,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    } catch (error) {
      this.logger.error(`Failed to get widgets for workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Update widget status
   */
  async updateWidgetStatus(
    workspaceId: string,
    service: WidgetService,
    status: boolean,
  ): Promise<Widget> {
    try {
      return await this.prisma.widget.update({
        where: {
          workspaceId_service: {
            workspaceId,
            service,
          },
        },
        data: {
          status,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to update widget status ${service} for workspace ${workspaceId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Add target (channel/room/group ID) to widget targets array
   */
  async addTarget(workspaceId: string, service: WidgetService, targetId: string): Promise<Widget> {
    try {
      const widget = await this.getWidget(workspaceId, service);
      if (!widget) {
        throw new Error(`Widget not found for workspace ${workspaceId}`);
      }

      // Add target if not already in array
      const currentTargets = widget.targets || [];
      if (!currentTargets.includes(targetId)) {
        const updatedTargets = [...currentTargets, targetId];
        return await this.prisma.widget.update({
          where: {
            workspaceId_service: {
              workspaceId,
              service,
            },
          },
          data: {
            targets: updatedTargets,
            updatedAt: new Date(),
          },
        });
      }
      return widget;
    } catch (error) {
      this.logger.error(
        `Failed to add target ${targetId} to widget ${service} for workspace ${workspaceId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Remove target (channel/room/group ID) from widget targets array
   */
  async removeTarget(
    workspaceId: string,
    service: WidgetService,
    targetId: string,
  ): Promise<Widget> {
    try {
      const widget = await this.getWidget(workspaceId, service);
      if (!widget) {
        throw new Error(`Widget not found for workspace ${workspaceId}`);
      }

      // Remove target from array
      const currentTargets = widget.targets || [];
      const updatedTargets = currentTargets.filter((id) => id !== targetId);

      return await this.prisma.widget.update({
        where: {
          workspaceId_service: {
            workspaceId,
            service,
          },
        },
        data: {
          targets: updatedTargets,
          updatedAt: new Date(),
        },
      });
    } catch (error) {
      this.logger.error(
        `Failed to remove target ${targetId} from widget ${service} for workspace ${workspaceId}:`,
        error,
      );
      throw error;
    }
  }

  /**
   * Delete widget
   */
  async deleteWidget(workspaceId: string, service: WidgetService): Promise<void> {
    try {
      await this.prisma.widget.delete({
        where: {
          workspaceId_service: {
            workspaceId,
            service,
          },
        },
      });
      this.logger.log(`Widget ${service} deleted for workspace ${workspaceId}`);
    } catch (error) {
      this.logger.error(`Failed to delete widget ${service} for workspace ${workspaceId}:`, error);
      throw error;
    }
  }

  /**
   * Find widget by teamId (for Slack) - searches in credentials
   * This is a service-specific helper for Slack integration
   */
  async findWidgetByTeamId(teamId: string, service: WidgetService): Promise<Widget | null> {
    try {
      // Get all active widgets for this service and filter by teamId in credentials
      const widgets = await this.prisma.widget.findMany({
        where: {
          service,
          status: true,
        },
      });

      // Filter by teamId in credentials
      const widget = widgets.find((w) => {
        const credentials = w.credentials as { teamId?: string } | null;
        return credentials?.teamId === teamId;
      });

      return widget || null;
    } catch (error) {
      this.logger.error(`Failed to find widget by teamId ${teamId} for service ${service}:`, error);
      return null;
    }
  }

  /**
   * Get all widgets for a service type
   */
  async getWidgetsByService(service: WidgetService): Promise<Widget[]> {
    try {
      return await this.prisma.widget.findMany({
        where: {
          service,
          status: true,
        },
        orderBy: {
          createdAt: 'desc',
        },
      });
    } catch (error) {
      this.logger.error(`Failed to get widgets for service ${service}:`, error);
      throw error;
    }
  }
}
