import { combineReducers, configureStore } from '@reduxjs/toolkit';
import {
  FLUSH,
  PAUSE,
  PERSIST,
  PURGE,
  REGISTER,
  REHYDRATE,
  persistReducer,
  persistStore,
} from 'redux-persist';
import checkoutReducer from '../features/checkout/checkoutSlice';
import { createTransactionsApi } from '../features/checkout/api/transactionsApi';
import transactionReducer from '../features/checkout/transactionSlice';
import { createAcceptanceApi } from '../features/payment/api/acceptanceApi';
import { createCardTokenApi } from '../features/payment/api/cardTokenApi';
import paymentReducer from '../features/payment/paymentSlice';
import { createProductsApi } from '../features/products/api/productsApi';
import productsReducer from '../features/products/productsSlice';
import { env } from '../shared/config/env';
import { webStorage } from '../shared/storage/webStorage';
import type { ThunkExtra } from './extra';

// Explicit whitelist: only these keys survive a refresh. Anything card-related must stay out.
const checkoutPersistConfig = {
  key: 'checkout',
  version: 1,
  storage: webStorage,
  whitelist: ['step', 'productId', 'quantity', 'delivery', 'transactionId'],
};

const rootReducer = combineReducers({
  checkout: persistReducer(checkoutPersistConfig, checkoutReducer),
  // Not persisted: stock must always come fresh from the server.
  products: productsReducer,
  transaction: transactionReducer,
  payment: paymentReducer,
});

export function makeStore(deps: Partial<ThunkExtra> = {}) {
  const extra: ThunkExtra = {
    productsApi: deps.productsApi ?? createProductsApi(env.apiUrl),
    transactionsApi: deps.transactionsApi ?? createTransactionsApi(env.apiUrl),
    acceptanceApi: deps.acceptanceApi ?? createAcceptanceApi(env.apiUrl),
    cardTokenApi:
      deps.cardTokenApi ??
      createCardTokenApi({ baseUrl: env.paymentApiUrl, publicKey: env.paymentPublicKey }),
  };
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware({
        thunk: { extraArgument: extra },
        serializableCheck: {
          ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
        },
      }),
  });
  return { store, persistor: persistStore(store) };
}

export type AppStore = ReturnType<typeof makeStore>['store'];
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
