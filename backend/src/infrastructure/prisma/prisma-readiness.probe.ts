import { Injectable } from '@nestjs/common';
import type { ReadinessProbe } from '../../application/ports/readiness-probe';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaReadinessProbe implements ReadinessProbe {
  constructor(private readonly prisma: PrismaService) {}

  async isReady(): Promise<boolean> {
    await this.prisma.$queryRaw`SELECT 1`;
    return true;
  }
}
