import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { HEALTH_RESPONSE_SCHEMA } from './swagger-schemas';

@ApiTags('health')
@Controller('health')
export class HealthController {
  @Get()
  @ApiOperation({ summary: 'Liveness probe' })
  @ApiResponse({ status: 200, schema: HEALTH_RESPONSE_SCHEMA })
  check(): { status: 'ok' } {
    return { status: 'ok' };
  }
}
