import { Controller, Get, Param, ParseUUIDPipe } from '@nestjs/common';
import { GetProductUseCase } from '../../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../../application/use-cases/list-products.use-case';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { match } from '../../../domain/shared/result';
import { toHttpException } from '../http-error.mapper';
import {
  ERROR_RESPONSE_SCHEMA,
  PRODUCT_RESPONSE_SCHEMA,
} from '../swagger-schemas';
import { presentProduct } from './product.presenter';
import type { ProductResponse } from './product.presenter';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly listProducts: ListProductsUseCase,
    private readonly getProduct: GetProductUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List products with their current stock' })
  @ApiResponse({
    status: 200,
    schema: { type: 'array', items: PRODUCT_RESPONSE_SCHEMA },
  })
  async list(): Promise<ProductResponse[]> {
    return match(await this.listProducts.execute(), {
      ok: (products) => products.map(presentProduct),
      err: (error) => {
        throw toHttpException(error);
      },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get one product' })
  @ApiResponse({ status: 200, schema: PRODUCT_RESPONSE_SCHEMA })
  @ApiResponse({ status: 400, description: 'The id is not a UUID' })
  @ApiResponse({
    status: 404,
    description: 'PRODUCT_NOT_FOUND',
    schema: ERROR_RESPONSE_SCHEMA,
  })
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
