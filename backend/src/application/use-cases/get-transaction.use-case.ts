import { err, ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { Transaction } from '../../domain/transaction/transaction';
import type { TransactionRepository } from '../ports/transaction.repository';
import { applicationError } from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';

export class GetTransactionUseCase {
  constructor(private readonly transactions: TransactionRepository) {}

  async execute(id: string): AsyncResult<Transaction, ApplicationError> {
    const transaction = await this.transactions.findById(id);
    return transaction
      ? ok(transaction)
      : err(
          applicationError(
            'TRANSACTION_NOT_FOUND',
            `Transaction ${id} was not found`,
          ),
        );
  }
}
