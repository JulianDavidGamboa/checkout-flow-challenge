import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { parseOrigins } from './infrastructure/config/env.validation';
import { configureApp } from './presentation/http/configure-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  const config = app.get(ConfigService);

  configureApp(app, parseOrigins(config.getOrThrow<string>('CORS_ORIGINS')), {
    trustProxyHops: config.getOrThrow<number>('TRUST_PROXY_HOPS'),
  });
  await app.listen(config.getOrThrow<number>('PORT'));
}

void bootstrap();
