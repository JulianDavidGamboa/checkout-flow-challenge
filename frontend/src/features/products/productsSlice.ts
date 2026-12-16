import { createAsyncThunk, createSlice } from '@reduxjs/toolkit';
import type { ThunkExtra } from '../../app/extra';
import { ApiError } from '../../shared/api/http';
import type { Product } from './types';

export type ProductsStatus = 'idle' | 'loading' | 'succeeded' | 'failed';

export interface ProductsState {
  items: Product[];
  status: ProductsStatus;
  error: string | null;
}

const initialState: ProductsState = { items: [], status: 'idle', error: null };

const GENERIC_ERROR = 'Something went wrong loading the products.';

const isAbort = (error: unknown): boolean =>
  error instanceof DOMException && error.name === 'AbortError';

export const fetchProducts = createAsyncThunk<
  Product[],
  void,
  { extra: ThunkExtra; rejectValue: string }
>('products/fetch', async (_arg, { extra, signal, rejectWithValue }) => {
  try {
    return await extra.productsApi.list(signal);
  } catch (error) {
    // A cancelled request is not a failure: the caller already moved on.
    if (isAbort(error)) throw error;
    return rejectWithValue(error instanceof ApiError ? error.message : GENERIC_ERROR);
  }
});

const productsSlice = createSlice({
  name: 'products',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      // Items stay while refreshing: the page keeps showing the last list and swaps in fresh stock.
      .addCase(fetchProducts.pending, (state) => {
        state.status = 'loading';
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        state.items = action.payload;
        state.status = 'succeeded';
        state.error = null;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        if (action.meta.aborted || action.error.name === 'AbortError') return;
        state.status = 'failed';
        state.error = action.payload ?? GENERIC_ERROR;
      });
  },
});

type SliceRoot = { products: ProductsState };

export const selectProducts = (state: SliceRoot): Product[] => state.products.items;
export const selectProductsStatus = (state: SliceRoot): ProductsStatus => state.products.status;
export const selectProductsError = (state: SliceRoot): string | null => state.products.error;

export default productsSlice.reducer;
