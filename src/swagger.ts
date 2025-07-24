import { Logger } from '@nestjs/common';
import { INestApplication } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder, OpenAPIObject } from '@nestjs/swagger';

export function setupSwagger(app: INestApplication) {
  const port = process.env.PORT;
  const logger = new Logger('swagger setup');
  const options = new DocumentBuilder()
    .setTitle('BANK AUTOMATION 1.0 API PROVIDER')
    .setDescription('BANK AUTOMATION SERVICE FOR RAHAT')
    .setVersion('1.0.0')
    .build();
  const document: OpenAPIObject = SwaggerModule.createDocument(app, options);
  SwaggerModule.setup('/api/docs', app, document);
  logger.log(
    `Swagger Documentation running on the url http://localhost:${port}/api/docs`,
  );
}
