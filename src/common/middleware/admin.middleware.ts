import { Injectable, NestMiddleware, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { FastifyRequest, FastifyReply } from 'fastify';
import { PrismaService } from '@prisma/prisma.service';

interface RequestWithUser extends FastifyRequest {
  user?: {
    email: string;
    isAllowlisted: boolean;
    effectiveOrgId: string;
  };
}

@Injectable()
export class AdminMiddleware implements NestMiddleware {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async use(req: RequestWithUser, res: FastifyReply, next: () => void) {
    const url = req.url || req.raw?.url || '';

    // Only run for admin routes
    if (!url.startsWith('/api/v1/admin') && !url.startsWith('/api/v1/embeddings/admin')) {
      return next();
    }

    try {
      const token = req.headers['access_token'] as string;
      if (!token) throw new UnauthorizedException('Missing access_token header');

      // Decode base64 token
      const baseToken = token.replace('base64-', '');
      const tokenData = Buffer.from(baseToken, 'base64').toString('utf-8');
      const { access_token } = JSON.parse(tokenData) as {
        access_token: string;
      };

      // Verify JWT
      const payload = this.jwtService.verify<{ email: string }>(access_token, {
        secret: process.env.JWT_SECRET,
      });

      const email = payload.email;
      if (!email) throw new UnauthorizedException('Email missing in token');

      // Check if email exists in user_allowlist
      const allowRow = await this.prisma.user_allowlist.findUnique({
        where: { email },
      });

      if (!allowRow) {
        throw new UnauthorizedException('User is not allowlisted as admin');
      }

      // Attach admin info to request
      req.user = {
        email,
        isAllowlisted: true,
        effectiveOrgId: 'admin',
      };

      next();
    } catch (err) {
      console.error('AdminMiddleware error:', err);
      throw new UnauthorizedException('Admin authentication failed');
    }
  }
}
