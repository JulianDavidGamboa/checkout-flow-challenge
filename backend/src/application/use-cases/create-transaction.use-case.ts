import type { Customer, CustomerInput } from '../../domain/customer/customer';
import type { Product } from '../../domain/product/product';
import { calculateAmounts } from '../../domain/pricing/calculate-amounts';
import type { Amounts } from '../../domain/pricing/calculate-amounts';
import { Railway } from '../../domain/shared/railway';
import { err, mapErr, ok } from '../../domain/shared/result';
import type { AsyncResult, Result } from '../../domain/shared/result';
import type {
  DeliveryAddress,
  Transaction,
} from '../../domain/transaction/transaction';
import type { CustomerRepository } from '../ports/customer.repository';
import type { ProductRepository } from '../ports/product.repository';
import type { ReferenceGenerator } from '../ports/reference-generator';
import type { TransactionRepository } from '../ports/transaction.repository';
import { applicationError, fromDomainError } from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';
import type { PricingConfig } from '../shared/pricing-config';

export interface CreateTransactionInput {
  productId: string;
  quantity: number;
  customer: CustomerInput;
  delivery: DeliveryAddress;
}

type WithProduct = CreateTransactionInput & { product: Product };
type WithAmounts = WithProduct & { amounts: Amounts };
type WithCustomer = WithAmounts & { customerRecord: Customer };

/**
 * Opens a PENDING transaction. Amounts are always computed here, never taken from the client.
 * Pipeline: validate -> load product -> check stock -> price -> upsert customer -> persist.
 * Nothing is written until every business check has passed.
 */
export class CreateTransactionUseCase {
  constructor(
    private readonly products: ProductRepository,
    private readonly customers: CustomerRepository,
    private readonly transactions: TransactionRepository,
    private readonly references: ReferenceGenerator,
    private readonly pricing: PricingConfig,
  ) {}

  execute(
    input: CreateTransactionInput,
  ): AsyncResult<Transaction, ApplicationError> {
    return Railway.from<CreateTransactionInput, ApplicationError>(
      this.validateQuantity(input),
    )
      .then((valid) => this.loadProduct(valid))
      .then((ctx) => this.ensureStock(ctx))
      .then((ctx) => this.price(ctx))
      .then((ctx) => this.saveCustomer(ctx))
      .then((ctx) => this.persist(ctx))
      .run();
  }

  private validateQuantity(
    input: CreateTransactionInput,
  ): Result<CreateTransactionInput, ApplicationError> {
    if (!Number.isInteger(input.quantity) || input.quantity < 1) {
      return err(
        applicationError(
          'INVALID_QUANTITY',
          'Quantity must be a positive integer',
        ),
      );
    }
    if (input.quantity > this.pricing.maxQuantityPerOrder) {
      return err(
        applicationError(
          'QUANTITY_LIMIT_EXCEEDED',
          `At most ${this.pricing.maxQuantityPerOrder} units can be bought per order`,
        ),
      );
    }
    return ok(input);
  }

  private async loadProduct(
    input: CreateTransactionInput,
  ): AsyncResult<WithProduct, ApplicationError> {
    const product = await this.products.findById(input.productId);
    return product
      ? ok({ ...input, product })
      : err(
          applicationError(
            'PRODUCT_NOT_FOUND',
            `Product ${input.productId} was not found`,
          ),
        );
  }

  private ensureStock(ctx: WithProduct): Result<WithProduct, ApplicationError> {
    return ctx.product.stock >= ctx.quantity
      ? ok(ctx)
      : err(
          applicationError(
            'STOCK_INSUFFICIENT',
            `Only ${ctx.product.stock} unit(s) available, ${ctx.quantity} requested`,
          ),
        );
  }

  private price(ctx: WithProduct): Result<WithAmounts, ApplicationError> {
    const amounts = mapErr(
      calculateAmounts({
        unitPrice: ctx.product.price,
        quantity: ctx.quantity,
        baseFee: this.pricing.baseFee,
        deliveryFee: this.pricing.deliveryFee,
      }),
      fromDomainError,
    );
    return amounts.ok ? ok({ ...ctx, amounts: amounts.value }) : amounts;
  }

  private async saveCustomer(
    ctx: WithAmounts,
  ): AsyncResult<WithCustomer, ApplicationError> {
    const { customer } = await this.customers.upsertByEmail(ctx.customer);
    return ok({ ...ctx, customerRecord: customer });
  }

  private async persist(
    ctx: WithCustomer,
  ): AsyncResult<Transaction, ApplicationError> {
    return ok(
      await this.transactions.createPending({
        reference: this.references.generate(),
        productId: ctx.product.id,
        customerId: ctx.customerRecord.id,
        quantity: ctx.quantity,
        amounts: ctx.amounts,
        currency: 'COP',
        delivery: ctx.delivery,
      }),
    );
  }
}
