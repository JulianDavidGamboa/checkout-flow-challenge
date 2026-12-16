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
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { PayTransactionUseCase } from '../../../application/use-cases/pay-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { RATE_LIMITS } from '../rate-limits';
import { CreateTransactionDto } from './create-transaction.dto';
import { PayTransactionDto } from './pay-transaction.dto';
import { presentPayment, presentTransaction } from './transaction.presenter';
import type {
  PaymentResponse,
  TransactionResponse,
} from './transaction.presenter';

@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
    private readonly payTransaction: PayTransactionUseCase,
  ) {}

  @Post()
  @Throttle(RATE_LIMITS.createTransaction)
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
