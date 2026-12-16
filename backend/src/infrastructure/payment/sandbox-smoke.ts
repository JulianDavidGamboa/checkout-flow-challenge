/**
 * Manual end-to-end check of HttpPaymentGateway against the provider sandbox.
 * Usage: PAYMENT_API_URL=... PAYMENT_PUBLIC_KEY=... PAYMENT_PRIVATE_KEY=... \
 *        PAYMENT_INTEGRITY_SECRET=... npm run build && npm run smoke:payment
 * It tokenizes a sandbox test card the way the browser would, then charges through the gateway.
 */
import { Money } from '../../domain/money/money';
import { awaitFinalStatus } from '../../application/services/await-final-status';
import { HttpPaymentGateway } from './http-payment.gateway';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env var ${name}`);
  return value;
}

async function tokenize(
  baseUrl: string,
  publicKey: string,
  number: string,
): Promise<string> {
  const response = await fetch(`${baseUrl}/tokens/cards`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${publicKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      number,
      cvc: '123',
      exp_month: '08',
      exp_year: '30',
      card_holder: 'Smoke Test',
    }),
  });
  const body = (await response.json()) as { data?: { id?: string } };
  if (!body.data?.id)
    throw new Error(`Tokenization failed with status ${response.status}`);
  return body.data.id;
}

async function run(): Promise<void> {
  const baseUrl = required('PAYMENT_API_URL');
  const publicKey = required('PAYMENT_PUBLIC_KEY');
  const gateway = new HttpPaymentGateway({
    baseUrl,
    publicKey,
    privateKey: required('PAYMENT_PRIVATE_KEY'),
    integritySecret: required('PAYMENT_INTEGRITY_SECRET'),
    timeoutMs: 10000,
    getRetries: 2,
  });
  const amount = Money.fromCents(11100000);
  if (!amount.ok) throw new Error(amount.error.message);

  const cases = [
    {
      label: 'approved card',
      number: '4242424242424242',
      expected: 'APPROVED',
    },
    {
      label: 'declined card',
      number: '4111111111111111',
      expected: 'DECLINED',
    },
  ];

  for (const testCase of cases) {
    const acceptance = await gateway.getAcceptanceTokens();
    if (!acceptance.ok) throw new Error(`acceptance: ${acceptance.error.kind}`);

    const charge = await gateway.charge({
      reference: `SMOKE-${Date.now()}-${testCase.expected}`,
      amount: amount.value,
      currency: 'COP',
      customerEmail: 'smoke@example.com',
      cardToken: await tokenize(baseUrl, publicKey, testCase.number),
      installments: 1,
      acceptanceToken: acceptance.value.acceptanceToken.token,
      personalDataAuthToken: acceptance.value.personalDataAuth.token,
    });
    if (!charge.ok)
      throw new Error(
        `charge: ${charge.error.kind} ${charge.error.messages.join('; ')}`,
      );

    const final = await awaitFinalStatus(gateway, charge.value.id, {
      attempts: 10,
      intervalMs: 1000,
    });
    if (!final.ok) throw new Error(`poll: ${final.error.kind}`);

    const verdict = final.value.status === testCase.expected ? 'OK ' : 'FAIL';
    console.log(
      `${verdict} ${testCase.label}: created=${charge.value.status} final=${final.value.status}`,
    );
    if (verdict === 'FAIL') process.exitCode = 1;
  }
}

run().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
