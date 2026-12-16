import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { GetProductUseCase } from '../../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../../application/use-cases/list-products.use-case';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import { presentProduct } from './product.presenter';
import type { ProductResponse } from './product.presenter';

@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  async list(): Promise<ProductResponse[]> {
    return match(await this.listProducts.execute(), {
      ok: (products) => products.map(presentProduct),
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  @Get(':id')
  async detail(
    @Param('id', new ParseUUIDPipe()) id: string,
  ): Promise<ProductResponse> {
    return match(await this.getProduct.execute(id), {
      ok: presentProduct,
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }
}
