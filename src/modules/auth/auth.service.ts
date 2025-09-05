import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AuthService {
  constructor(private prisma: PrismaService) {}

  async signup(email: string, userId: string) {
    try {
      // Create personal organization
      const orgName = email.includes('@')
        ? `${email.split('@')[0]}'s Workspace`
        : `${email}'s Workspace`;
      const orgSlug = `user-${userId}`;
      const organization = await this.prisma.organization.create({
        data: {
          name: orgName,
          slug: orgSlug,
          isPersonal: true,
          ownerId: userId,
          users: {
            create: { userId, role: 'OWNER' },
          },
        },
      });

      // Create default OrgSettings
      await this.prisma.orgSettings.create({
        data: {
          orgId: organization.id,
        },
      });
      return organization;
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
