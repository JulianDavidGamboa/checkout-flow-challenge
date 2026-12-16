import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const DOCS_PATH = 'docs';

/** Serves the interactive docs at /docs and the raw OpenAPI document at /docs-json. */
export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle('Checkout API')
    .setDescription(
      'Card-payment checkout: products, customers, transactions and payments. ' +
        'Amounts are integers in COP cents. Card data never reaches this API: the browser ' +
        'tokenizes the card with the payment provider and sends only the token.',
    )
    .setVersion('1.0')
    .build();
  SwaggerModule.setup(
    DOCS_PATH,
    app,
    SwaggerModule.createDocument(app, config),
  );
}
