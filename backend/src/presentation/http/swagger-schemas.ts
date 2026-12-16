/** The subset of an OpenAPI schema we use (the package does not export its own type for it). */
export interface SchemaObject {
  type?: string;
  format?: string;
  description?: string;
  example?: unknown;
  enum?: string[];
  nullable?: boolean;
  items?: SchemaObject;
  properties?: Record<string, SchemaObject>;
  required?: string[];
}

/**
 * Response bodies are built by presenters returning plain interfaces, which Swagger cannot read,
 * so their schemas are declared here. swagger.spec.ts fails if a presenter and its schema drift.
 */
const string = { type: 'string' } as const;
const integer = { type: 'integer' } as const;

const object = (
  properties: Record<string, SchemaObject>,
  required: string[] = Object.keys(properties),
): SchemaObject & { properties: Record<string, SchemaObject> } => ({
  type: 'object',
  properties,
  required,
});

export const PRODUCT_RESPONSE_SCHEMA = object({
  id: { type: 'string', format: 'uuid' },
  name: string,
  description: string,
  imageUrl: string,
  priceCents: { ...integer, description: 'Unit price in COP cents' },
  currency: { type: 'string', example: 'COP' },
  stock: integer,
});

export const CUSTOMER_RESPONSE_SCHEMA = object({
  id: { type: 'string', format: 'uuid' },
  fullName: string,
  email: { type: 'string', format: 'email' },
  phone: string,
});

const AMOUNTS = object({
  productCents: integer,
  baseFeeCents: integer,
  deliveryFeeCents: integer,
  totalCents: { ...integer, description: 'What the customer is charged' },
});

const TRANSACTION_PROPERTIES: Record<string, SchemaObject> = {
  id: { type: 'string', format: 'uuid' },
  reference: { type: 'string', example: 'TXN-3F9A1C0D5B7E2468' },
  status: {
    type: 'string',
    enum: ['PENDING', 'APPROVED', 'DECLINED', 'ERROR'],
  },
  productId: { type: 'string', format: 'uuid' },
  quantity: integer,
  currency: { type: 'string', example: 'COP' },
  amounts: AMOUNTS,
  createdAt: { type: 'string', format: 'date-time' },
};

export const TRANSACTION_RESPONSE_SCHEMA = object(TRANSACTION_PROPERTIES);

export const PAYMENT_RESPONSE_SCHEMA = object({
  ...TRANSACTION_PROPERTIES,
  deliveryId: {
    type: 'string',
    format: 'uuid',
    nullable: true,
    description: 'Set only when the payment was APPROVED',
  },
});

const ACCEPTANCE_DOCUMENT = object({
  token: {
    type: 'string',
    description: 'Single-use. Fetch a new pair for every payment attempt.',
  },
  permalink: { type: 'string', format: 'uri' },
});

export const ACCEPTANCE_RESPONSE_SCHEMA = object({
  acceptanceToken: ACCEPTANCE_DOCUMENT,
  personalDataAuth: ACCEPTANCE_DOCUMENT,
});

export const ERROR_RESPONSE_SCHEMA = object({
  code: { type: 'string', example: 'STOCK_INSUFFICIENT' },
  message: string,
});

export const HEALTH_RESPONSE_SCHEMA = object({
  status: { type: 'string', example: 'ok' },
});

export const READY_RESPONSE_SCHEMA = object({
  status: { type: 'string', example: 'ready' },
});

export const WEBHOOK_BODY_SCHEMA: SchemaObject = {
  type: 'object',
  description:
    'Event sent by the payment provider. Authenticated by signature.checksum (and the X-Event-Checksum header), not by a session.',
  example: {
    event: 'transaction.updated',
    data: {
      transaction: {
        id: 'prov-123',
        reference: 'TXN-3F9A1C0D5B7E2468',
        status: 'APPROVED',
        amount_in_cents: 11100000,
      },
    },
    environment: 'test',
    signature: {
      properties: [
        'transaction.id',
        'transaction.status',
        'transaction.amount_in_cents',
      ],
      checksum:
        '5A18EC5E8FDB7DF463E9F94774CBA8F583BA21BD04A09CEFF2EA68A4BC0AEFBE',
    },
    timestamp: 1530291411,
    sent_at: '2026-01-01T00:00:00.000Z',
  },
};
