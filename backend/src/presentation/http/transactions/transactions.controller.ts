import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { CreateTransactionUseCase } from '../../../application/use-cases/create-transaction.use-case';
import { GetTransactionUseCase } from '../../../application/use-cases/get-transaction.use-case';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { CreateTransactionDto } from './create-transaction.dto';
import { presentTransaction } from './transaction.presenter';
import type { TransactionResponse } from './transaction.presenter';

@Controller('transactions')
export class TransactionsController {
  constructor(
    private readonly createTransaction: CreateTransactionUseCase,
    private readonly getTransaction: GetTransactionUseCase,
  ) {}

  @Post()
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
}
