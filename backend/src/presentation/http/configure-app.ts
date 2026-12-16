import { HttpStatus, INestApplication, ValidationPipe } from '@nestjs/common';
import type { Express, NextFunction, Request, Response } from 'express';
import helmet from 'helmet';

import { setupSwagger } from './setup-swagger';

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
  // Strict policy for the API. The Swagger UI loads its own inline script and styles, so only
  // its path gets a relaxed policy (and without upgrade-insecure-requests, which breaks it on http).
  const strict = helmet();
  const docs = helmet({
    contentSecurityPolicy: {
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'script-src': ["'self'", "'unsafe-inline'"],
        'upgrade-insecure-requests': null,
      },
    },
  });
  app.use((req: Request, res: Response, next: NextFunction) =>
    (/^\/docs(\/|$)/.test(req.path) ? docs : strict)(req, res, next),
  );
  app.enableCors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    // Lets the browser (and our frontend) read the id to quote in a bug report.
    exposedHeaders: ['X-Request-Id'],
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      errorHttpStatusCode: HttpStatus.UNPROCESSABLE_ENTITY,
    }),
  );
  setupSwagger(app);
}
