import {
  CallHandler,
  ExecutionContext,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger('HTTP_REQUEST');
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    // Extract request and response objects
    const req = context
      .switchToHttp()
      .getRequest<import('fastify').FastifyRequest>();
    const res = context
      .switchToHttp()
      .getResponse<import('fastify').FastifyReply>();

    // Construct log message
    const logMessage =
      `METHOD - ${req.method} | URL - ${req.url} | ` +
      `${this.getColorizedStatusCode(res.statusCode)}`;

    // Handle the observable
    return next.handle().pipe(
      tap(() => {
        // Log request details on success
        if (req.url) {
          this.logger.log(logMessage);
        }
      }),
      catchError((error) => {
        // Log request details on error and rethrow the error
        if (req.url) {
          this.logger.log(logMessage);
        }
        throw error;
      }),
    );
  }

  private getColorizedStatusCode(statusCode: number): string {
    // ANSI escape codes for colorization
    const yellow = '\x1b[33m';
    const reset = '\x1b[0m';
    return `${yellow}${statusCode}${reset}`;
  }
}
