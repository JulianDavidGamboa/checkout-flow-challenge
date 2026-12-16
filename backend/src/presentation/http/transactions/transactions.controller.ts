import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
} from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { PayTransactionUseCase } from '../../../application/use-cases/pay-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { RATE_LIMITS } from '../rate-limits';
import {
  ERROR_RESPONSE_SCHEMA,
  PAYMENT_RESPONSE_SCHEMA,
  TRANSACTION_RESPONSE_SCHEMA,
} from '../swagger-schemas';
import { CreateTransactionDto } from './create-transaction.dto';
import { PayTransactionDto } from './pay-transaction.dto';
import { presentPayment, presentTransaction } from './transaction.presenter';
import type {
  PaymentResponse,
  TransactionResponse,
} from './transaction.presenter';

@ApiTags('transactions')
@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly payTransaction: PayTransactionUseCase,
  ) {}

  @Post()
  @Throttle(RATE_LIMITS.createTransaction)
  @ApiOperation({
    summary: 'Open a PENDING transaction',
    description:
      'Amounts are computed on the server from the product price and the configured fees. Stock is checked here and again when paying.',
  })
  @ApiResponse({ status: 201, schema: TRANSACTION_RESPONSE_SCHEMA })
  @ApiResponse({
    status: 404,
    description: 'PRODUCT_NOT_FOUND',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 409,
    description: 'STOCK_INSUFFICIENT',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 422,
    description: 'Invalid body, or QUANTITY_LIMIT_EXCEEDED',
  })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  async create(
    @Body() dto: CreateTransactionDto,
  ): Promise<TransactionResponse> {
    const result = await this.createTransaction.execute({
      productId: dto.productId,
      quantity: dto.quantity,
      customer: dto.customer,
      delivery: { ...dto.delivery, notes: dto.delivery.notes ?? '' },
    });
    return match(result, {
      ok: presentTransaction,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Current status and amounts of a transaction' })
  @ApiResponse({ status: 200, schema: TRANSACTION_RESPONSE_SCHEMA })
  @ApiResponse({ status: 400, description: 'The id is not a UUID' })
  @ApiResponse({
    status: 404,
    description: 'TRANSACTION_NOT_FOUND',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  async detail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<TransactionResponse> {
    return match(await this.getTransaction.execute(id), {
      ok: presentTransaction,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  /**
   * Idempotent: repeating the call returns the stored result and never charges twice.
   * 200 = final answer (APPROVED, DECLINED or ERROR); 202 = still PENDING at the provider.
   */
  @Post(':id/pay')
  @Throttle(RATE_LIMITS.pay)
  @ApiOperation({
    summary: 'Charge a card token for a PENDING transaction',
    description:
      'Idempotent: repeating the call returns the stored result and never charges twice. Obtain cardToken from the provider in the browser, and fresh acceptance tokens from GET /payments/acceptance.',
  })
  @ApiResponse({
    status: 200,
    description: 'Final answer: APPROVED, DECLINED or ERROR',
    schema: PAYMENT_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 202,
    description:
      'The provider has not settled yet; the transaction stays PENDING',
    schema: PAYMENT_RESPONSE_SCHEMA,
  })
  @ApiResponse({ status: 400, description: 'The id is not a UUID' })
  @ApiResponse({
    status: 404,
    description: 'TRANSACTION_NOT_FOUND',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 409,
    description: 'STOCK_INSUFFICIENT, or PAYMENT_IN_PROGRESS (retry shortly)',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({
    status: 422,
    description:
      'Invalid body, or PAYMENT_REJECTED by the provider (for example a used acceptance token)',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded' })
  @ApiResponse({
    status: 502,
    description: 'PAYMENT_PROVIDER_UNAVAILABLE',
    schema: ERROR_RESPONSE_SCHEMA,
  })
  @HttpCode(HttpStatus.OK)
  async pay(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PayTransactionDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<PaymentResponse> {
    const result = await this.payTransaction.execute({
      transactionId: id,
      cardToken: dto.cardToken,
      acceptanceToken: dto.acceptanceToken,
      personalDataAuthToken: dto.personalDataAuthToken,
      installments: dto.installments,
    });
    return match(result, {
      ok: (outcome) => {
        if (outcome.transaction.status === 'PENDING') {
          res.status(HttpStatus.ACCEPTED);
        }
        return presentPayment(outcome);
      },
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
