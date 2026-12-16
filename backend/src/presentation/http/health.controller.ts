import {
  Controller,
  Get,
  Inject,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import {
  READINESS_PROBE,
  type ReadinessProbe,
} from '../../application/ports/readiness-probe';
import {
  HEALTH_RESPONSE_SCHEMA,
  READY_RESPONSE_SCHEMA,
} from './swagger-schemas';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    @Inject(READINESS_PROBE) private readonly readiness: ReadinessProbe,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Liveness probe: the process is up' })
  @ApiResponse({ status: 200, schema: HEALTH_RESPONSE_SCHEMA })
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }

  @Get('ready')
  @ApiOperation({
    summary: 'Readiness probe: the API can reach its database',
  })
  @ApiResponse({ status: 200, schema: READY_RESPONSE_SCHEMA })
  @ApiResponse({ status: 503, description: 'A dependency is not reachable' })
  async ready(): Promise<{ status: 'ready' }> {
    const ok = await this.readiness.isReady().catch(() => false);
    if (!ok) {
      // Never echo the driver error: it can contain hosts and credentials.
      throw new ServiceUnavailableException({ status: 'unavailable' });
    }
    return { status: 'ready' };
  }
}
