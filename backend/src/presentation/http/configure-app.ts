import { HttpStatus, INestApplication, ValidationPipe } from '@nestjs/common';
import type { Express } from 'express';
import helmet from 'helmet';

export const API_PREFIX = 'api/v1';

/** Shared HTTP setup so main.ts and tests boot the app identically. */
export function configureApp(
  app: INestApplication,
  allowedOrigins: string[],
  options: { trustProxyHops?: number } = {},
): void {
  // Behind a load balancer every request arrives from the proxy's address. Trusting exactly the
  // proxy hops we run makes req.ip the real client, so rate limits apply per client. With 0
  // (default) X-Forwarded-For is ignored, which stops clients from spoofing it.
  const hops = options.trustProxyHops ?? 0;
  (app.getHttpAdapter().getInstance() as Express).set('trust proxy', hops);
  app.setGlobalPrefix(API_PREFIX);
  app.use(helmet());
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    }),
  );
}
