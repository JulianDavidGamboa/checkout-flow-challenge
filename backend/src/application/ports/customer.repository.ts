import type { Customer, CustomerInput } from '../../domain/customer/customer';

export interface CustomerRepository {
  /** Creates the customer, or refreshes name/phone when the email already exists. */
  upsertByEmail(
    input: CustomerInput,
  ): Promise<{ customer: Customer; created: boolean }>;
}

export const CUSTOMER_REPOSITORY = Symbol('CustomerRepository');
