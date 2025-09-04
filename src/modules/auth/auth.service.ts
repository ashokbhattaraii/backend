import {
  Injectable,
  UnauthorizedException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async signup(email: string, password: string) {
    const hash = await bcrypt.hash(password, 10);
    try {
      // Create user
      const user = await this.prisma.user.create({
        data: { email, passwordHash: hash },
      });

      // Create personal organization
      const orgName = email.includes('@')
        ? `${email.split('@')[0]}'s Workspace`
        : `${email}'s Workspace`;
      const orgSlug = `user-${user.id}`;
      const organization = await this.prisma.organization.create({
        data: {
          name: orgName,
          slug: orgSlug,
          isPersonal: true,
          ownerId: user.id,
          users: {
            create: { userId: user.id, role: 'OWNER' },
          },
        },
      });

      // Create default OrgSettings
      await this.prisma.orgSettings.create({
        data: {
          orgId: organization.id,
        },
      });

      // Remove sensitive fields before returning
      const { passwordHash, ...safeUser } = user;
      return safeUser;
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

  async validateUser(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return user;
  }

  async login(email: string, password: string) {
    const user = await this.validateUser(email, password);
    const payload = { sub: user.id, email: user.email };
    return {
      access_token: this.jwtService.sign(payload),
    };
  }
}
