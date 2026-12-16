import { Body, Controller, Post, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { UpsertCustomerUseCase } from '../../../application/use-cases/upsert-customer.use-case';
import { match } from '../../../domain/shared/result';
import { CustomerDto } from '../dto/customer.dto';
import { toHttpException } from '../http-error.mapper';
import { CUSTOMER_RESPONSE_SCHEMA } from '../swagger-schemas';

interface CustomerResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

@ApiTags('customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly upsertCustomer: UpsertCustomerUseCase) {}

  @Post()
  @ApiOperation({
    summary:
      'Create a customer, or refresh name and phone when the email exists',
  })
  @ApiResponse({
    status: 201,
    description: 'New customer',
    schema: CUSTOMER_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 200,
    description: 'Existing customer, updated',
    schema: CUSTOMER_RESPONSE_SCHEMA,
  })
  @ApiResponse({ status: 422, description: 'Invalid body' })
  async upsert(
    @Body() dto: CustomerDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<CustomerResponse> {
    return match(await this.upsertCustomer.execute(dto), {
      ok: ({ customer, created }) => {
        res.status(created ? 201 : 200);
        return customer;
      },
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
