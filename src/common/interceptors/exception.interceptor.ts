import { CallHandler, ExecutionContext, HttpException } from '@nestjs/common';
import { HttpStatus, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

@Injectable()
export class ExceptionInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        catchError(() =>
          throwError(
            () => new HttpException('Exception interceptor message', HttpStatus.BAD_GATEWAY),
          ),
        ),
      );
  }
}
