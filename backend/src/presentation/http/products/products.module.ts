import { Module } from '@nestjs/common';
import { PRODUCT_REPOSITORY } from '../../../application/ports/product.repository';
import type { ProductRepository } from '../../../application/ports/product.repository';
import { GetProductUseCase } from '../../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../../application/use-cases/list-products.use-case';
import { PrismaProductRepository } from '../../../infrastructure/prisma/prisma-product.repository';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { ProductsController } from './products.controller';

// Use cases stay framework-free; Nest only wires them through factories.
@Module({
  controllers: [ProductsController],
  providers: [
    PrismaService,
    { provide: PRODUCT_REPOSITORY, useClass: PrismaProductRepository },
    {
      provide: ListProductsUseCase,
      useFactory: (repo: ProductRepository) => new ListProductsUseCase(repo),
      inject: [PRODUCT_REPOSITORY],
    },
    {
      provide: GetProductUseCase,
      useFactory: (repo: ProductRepository) => new GetProductUseCase(repo),
      inject: [PRODUCT_REPOSITORY],
    },
  ],
})
export class ProductsModule {}
