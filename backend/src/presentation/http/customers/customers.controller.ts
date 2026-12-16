import { Body, Controller, Post, Res } from '@nestjs/common';
import type { Response } from 'express';
import { UpsertCustomerUseCase } from '../../../application/use-cases/upsert-customer.use-case';
import { match } from '../../../domain/shared/result';
import { CustomerDto } from '../dto/customer.dto';
import { toHttpException } from '../http-error.mapper';

interface CustomerResponse {
  id: string;
  fullName: string;
  email: string;
  phone: string;
}

@Controller('customers')
export class CustomersController {
  constructor(private readonly upsertCustomer: UpsertCustomerUseCase) {}

  @Post()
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
