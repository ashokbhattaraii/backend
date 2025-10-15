import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  async signup(email: string, userId: string) {
    try {
      // Create personal workspace
      const orgName = email.includes('@')
        ? `${email.split('@')[0]}'s Workspace`
        : `${email}'s Workspace`;
      const workspaceSlug = `user-${userId}`;
      const workspace = await this.prisma.workspace.create({
        data: {
          name: orgName,
          slug: workspaceSlug,
          isPersonal: true,
          ownerId: userId,
          users: {
            create: { userId, role: 'OWNER' },
          },
        },
      });

      // Create default WorkspaceSettings
      await this.prisma.workspaceSettings.create({
        data: {
          workspaceId: workspace.id,
        },
      });
      return workspace;
    } catch (error) {
      // Prisma unique constraint error for email
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        (error as { code?: string })?.code === 'P2002' &&
        'meta' in error &&
        (error as { meta?: { target?: string[] } })?.meta?.target?.includes(
          'email',
        )
      ) {
        throw new ConflictException('A user with this email already exists.');
      }
      throw error;
    }
  }
}
