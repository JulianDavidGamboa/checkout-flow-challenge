import { Injectable } from '@nestjs/common';
import type { CustomerRepository } from '../../application/ports/customer.repository';
import type { Customer, CustomerInput } from '../../domain/customer/customer';
import { Prisma } from './generated/client';
import type { Customer as CustomerRow } from './generated/client';
import { PrismaService } from './prisma.service';

const toDomain = (row: CustomerRow): Customer => ({
  id: row.id,
  fullName: row.fullName,
  email: row.email,
  phone: row.phone,
});

@Injectable()
export class PrismaCustomerRepository implements CustomerRepository {
  constructor(private readonly prisma: PrismaService) {}

  async upsertByEmail(
    input: CustomerInput,
  ): Promise<{ customer: Customer; created: boolean }> {
    const existing = await this.prisma.customer.findUnique({
      where: { email: input.email },
    });
    if (existing) {
      return { customer: await this.refresh(input), created: false };
    }
    try {
      const row = await this.prisma.customer.create({ data: input });
      return { customer: toDomain(row), created: true };
    } catch (error) {
      // Another request created the same email between our read and insert.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        return { customer: await this.refresh(input), created: false };
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  private async refresh(input: CustomerInput): Promise<Customer> {
    const row = await this.prisma.customer.update({
      where: { email: input.email },
      data: { fullName: input.fullName, phone: input.phone },
    });
    return toDomain(row);
  }
}
