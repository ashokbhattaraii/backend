import {
  Injectable,
  NestMiddleware,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class UserMiddleware implements NestMiddleware {
  constructor(
    private jwtService: JwtService,
    private prisma: PrismaService,
  ) {}

  async use(req: any, res: any, next: any) {
    // Skip user check for auth and docs routes
    const url = req.url || req.raw?.url || '';
    if (url.startsWith('/api/v1/auth') || url.startsWith('/api/docs')) {
      return next();
    }
    const token = req.headers['access_token'] as string | undefined;
    if (!token) {
      throw new UnauthorizedException('Missing access_token header');
    }
    try {
      const payload = this.jwtService.verify(token, {
        secret: process.env.JWT_SECRET,
      });
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
      });
      if (!user) throw new UnauthorizedException('User not found');
      req.user = { id: user.id, email: user.email };
      next();
    } catch (err) {
      throw new UnauthorizedException('Invalid access token');
    }
  }
}
