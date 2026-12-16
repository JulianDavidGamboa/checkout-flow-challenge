import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import {
  databaseSettingsFromEnv,
  toPgPoolConfig,
} from '../config/database.config';
import { PrismaClient } from './generated/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(config: ConfigService) {
    const settings = databaseSettingsFromEnv({
      DATABASE_URL: config.get('DATABASE_URL'),
      DATABASE_SSL: config.get('DATABASE_SSL'),
      DATABASE_SSL_CA_PATH: config.get('DATABASE_SSL_CA_PATH'),
      DATABASE_POOL_MAX: config.get('DATABASE_POOL_MAX'),
    });
    super({ adapter: new PrismaPg(toPgPoolConfig(settings)) });
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
