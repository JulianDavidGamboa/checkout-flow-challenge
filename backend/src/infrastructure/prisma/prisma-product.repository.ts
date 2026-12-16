import { Injectable } from '@nestjs/common';
import type { ProductRepository } from '../../application/ports/product.repository';
import { Money } from '../../domain/money/money';
import type { Product } from '../../domain/product/product';
import type { Product as ProductRow } from './generated/client';
import { PrismaService } from './prisma.service';

@Injectable()
export class PrismaProductRepository implements ProductRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<Product[]> {
    const rows = await this.prisma.product.findMany({
      orderBy: { name: 'asc' },
    });
    return rows.map(toDomain);
  }

  async findById(id: string): Promise<Product | null> {
    const row = await this.prisma.product.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }
}

function toDomain(row: ProductRow): Product {
  const price = Money.fromCents(row.priceCents);
  if (!price.ok) {
    // Corrupt stored data is an infrastructure fault, not a business outcome.
    throw new Error(
      `Product ${row.id} has an invalid price: ${row.priceCents}`,
    );
  }
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    imageUrl: row.imageUrl,
    price: price.value,
    stock: row.stock,
  };
}
