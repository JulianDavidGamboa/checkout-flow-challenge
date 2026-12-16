import type { Product } from '../../domain/product/product';
import { ok } from '../../domain/shared/result';
import type { AsyncResult } from '../../domain/shared/result';
import type { ProductRepository } from '../ports/product.repository';
import type { ApplicationError } from '../shared/application-error';

export class ListProductsUseCase {
  constructor(private readonly products: ProductRepository) {}

  async execute(): AsyncResult<Product[], ApplicationError> {
    return ok(await this.products.findAll());
  }
}
