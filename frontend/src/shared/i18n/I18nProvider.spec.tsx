import { render, renderHook, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactNode } from 'react';
import { es, esByCode } from './es';
import type { MessageKey } from './es';
import { I18nProvider } from './I18nProvider';
import { initialLang, useI18n } from './i18n';

function Probe() {
  const { t, lang, setLang } = useI18n();
  return (
    <>
      <p>{t('Only {n} left', { n: 2 })}</p>
      <p data-testid="lang">{lang}</p>
      <button onClick={() => setLang('es')}>to-es</button>
      <button onClick={() => setLang('en')}>to-en</button>
    </>
  );
}

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>;

describe('i18n', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  describe('without a provider', () => {
    it('speaks English and still fills in values', () => {
      const { result } = renderHook(() => useI18n());

      expect(result.current.lang).toBe('en');
      expect(result.current.t('Pay {amount}', { amount: '$ 10' })).toBe('Pay $ 10');
      expect(result.current.t('Cancel')).toBe('Cancel');
    });
  });

  describe('choosing the language', () => {
    it('starts from the browser language when nothing was chosen', () => {
      jest.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-CO');
      expect(initialLang()).toBe('es');
      jest.spyOn(window.navigator, 'language', 'get').mockReturnValue('fr-FR');
      expect(initialLang()).toBe('en');
      jest.restoreAllMocks();
    });

    it('a saved choice wins over the browser language', () => {
      jest.spyOn(window.navigator, 'language', 'get').mockReturnValue('es-CO');
      localStorage.setItem('lang', 'en');

      expect(initialLang()).toBe('en');
      jest.restoreAllMocks();
    });

    it('translates, tags the page with the language and remembers the choice', async () => {
      render(<Probe />, { wrapper });
      expect(screen.getByText('Only 2 left')).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('en');

      await userEvent.click(screen.getByRole('button', { name: 'to-es' }));

      expect(screen.getByText('Solo quedan 2')).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('es');
      expect(localStorage.getItem('lang')).toBe('es');

      await userEvent.click(screen.getByRole('button', { name: 'to-en' }));
      expect(screen.getByText('Only 2 left')).toBeInTheDocument();
      expect(document.documentElement.lang).toBe('en');
    });

    it('still works when storage is blocked', async () => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });
      render(<Probe />, { wrapper });

      await userEvent.click(screen.getByRole('button', { name: 'to-es' }));

      expect(screen.getByTestId('lang')).toHaveTextContent('es');
      jest.restoreAllMocks();
    });
  });

  describe('texts that come from the server', () => {
    const spanish = () =>
      renderHook(() => useI18n(), {
        wrapper: ({ children }: { children: ReactNode }) => {
          localStorage.setItem('lang', 'es');
          return <I18nProvider>{children}</I18nProvider>;
        },
      }).result.current;

    it('uses the translation of a known error code', () => {
      expect(spanish().failure({ message: 'Not enough stock', code: 'STOCK_INSUFFICIENT' })).toBe(
        esByCode.STOCK_INSUFFICIENT,
      );
    });

    it('translates our own wording when there is no code', () => {
      expect(
        spanish().failure({ message: 'Could not load the terms to accept.', code: null }),
      ).toBe('No se pudieron cargar los términos para aceptar.');
    });

    it('shows an unknown server text as it came rather than hiding it', () => {
      expect(spanish().failure({ message: 'Something new', code: 'SOMETHING_NEW' })).toBe(
        'Something new',
      );
    });

    it('leaves English untouched', () => {
      const { result } = renderHook(() => useI18n());

      expect(
        result.current.failure({ message: 'Not enough stock', code: 'STOCK_INSUFFICIENT' }),
      ).toBe('Not enough stock');
    });
  });

  describe('the Spanish dictionary', () => {
    const entries = Object.entries(es) as Array<[MessageKey, string]>;

    it('has no empty translations', () => {
      expect(entries.filter(([, text]) => text.trim() === '')).toEqual([]);
    });

    it('keeps every {placeholder} of the English text', () => {
      const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
      const broken = entries.filter(([key, text]) => names(key).join() !== names(text).join());

      expect(broken).toEqual([]);
    });
  });
});
