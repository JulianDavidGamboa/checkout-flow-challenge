// Single access point for build-time config. Jest maps this module to test/env.stub.ts.
export const env = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api/v1',
  paymentApiUrl: import.meta.env.VITE_PAYMENT_API_URL ?? '',
  paymentPublicKey: import.meta.env.VITE_PAYMENT_PUBLIC_KEY ?? '',
};
