import { randomBytes } from 'crypto';
import { Injectable } from '@nestjs/common';
import type { ReferenceGenerator } from '../../application/ports/reference-generator';

@Injectable()
export class CryptoReferenceGenerator implements ReferenceGenerator {
  generate(): string {
    return `TXN-${randomBytes(8).toString('hex').toUpperCase()}`;
  }
}
