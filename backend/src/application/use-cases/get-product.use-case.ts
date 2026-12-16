import type { Product } from '../../domain/product/product';
import { err, ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { ProductRepository } from '../ports/product.repository';
import { applicationError } from '../shared/application-error';
import type { ApplicationError } from '../shared/application-error';

export class GetProductUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(id: string): AsyncResult<Product, ApplicationError> {
    const product = await this.products.findById(id);
    return product
      ? ok(product)
      : err(
          applicationError('PRODUCT_NOT_FOUND', `Product ${id} was not found`),
        );
  }
}
