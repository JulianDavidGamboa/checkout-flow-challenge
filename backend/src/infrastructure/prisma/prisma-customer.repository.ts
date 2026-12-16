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

  /**
   * Creates the customer, or finds the one that already has this email. An existing row is never
   * modified and its stored data is never returned: the endpoint is unauthenticated, so nobody has
   * proven they own the email, and overwriting would let anyone rewrite another person's name and
   * phone (or read them back). The caller only gets the id, plus the values it just sent.
   */
  async upsertByEmail(
    input: CustomerInput,
  ): Promise<{ customer: Customer; created: boolean }> {
    const existing = await this.prisma.customer.findUnique({
      where: { email: input.email },
    });
    if (existing)
      return { customer: this.echo(existing.id, input), created: false };
    try {
      const row = await this.prisma.customer.create({ data: input });
      return { customer: toDomain(row), created: true };
    } catch (error) {
      // Another request created the same email between our read and insert.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const winner = await this.prisma.customer.findUnique({
          where: { email: input.email },
        });
        if (winner)
          return { customer: this.echo(winner.id, input), created: false };
      }
      throw error;
    }
  }

  async findById(id: string): Promise<Customer | null> {
    const row = await this.prisma.customer.findUnique({ where: { id } });
    return row ? toDomain(row) : null;
  }

  private echo(id: string, input: CustomerInput): Customer {
    return { id, ...input };
  }
}
