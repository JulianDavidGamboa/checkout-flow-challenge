import type { Customer, CustomerInput } from '../../domain/customer/customer';
import { ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { CustomerRepository } from '../ports/customer.repository';
import type { ApplicationError } from '../shared/application-error';

export class UpsertCustomerUseCase {
  constructor(private readonly customers: CustomerRepository) {}

  async execute(
    input: CustomerInput,
  ): AsyncResult<{ customer: Customer; created: boolean }, ApplicationError> {
    return ok(await this.customers.upsertByEmail(input));
  }
}
