import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useAppDispatch, useAppSelector } from '../../../app/hooks';
import { useI18n } from '../../../shared/i18n/i18n';
import type { MessageKey } from '../../../shared/i18n/es';
import { Modal } from '../../../shared/ui/Modal';
import { selectProducts } from '../../products/productsSlice';
import { BrandLogo } from '../card/BrandLogo';
import { cardVault } from '../card/cardVault';
import {
  detectBrand,
  formatCardNumber,
  formatExpiry,
  validateCardNumber,
  validateCvc,
  validateExpiry,
  validateHolder,
} from '../card/cardValidation';
import { cancelCheckout, saveDelivery } from '../checkoutSlice';
import type { DeliveryDraft } from '../checkoutSlice';
import { emptyDelivery, validateDelivery } from '../delivery/deliveryValidation';
import { TextField } from './TextField';
import './checkout.css';

interface CardFields {
  number: string;
  expiry: string;
  cvc: string;
  holder: string;
}

type FieldName = keyof CardFields | keyof DeliveryDraft;
type Errors = Partial<Record<FieldName, MessageKey>>;

const emptyCard: CardFields = { number: '', expiry: '', cvc: '', holder: '' };

/** Document order, so a failed submit can move to the first field that needs attention. */
const FIELD_ORDER: FieldName[] = [
  'number',
  'expiry',
  'cvc',
  'holder',
  'fullName',
  'email',
  'phone',
  'address',
  'city',
  'region',
  'notes',
];

function cardErrors(card: CardFields): Errors {
  return {
    number: validateCardNumber(card.number) ?? undefined,
    expiry: validateExpiry(card.expiry) ?? undefined,
    cvc: validateCvc(card.cvc) ?? undefined,
    holder: validateHolder(card.holder) ?? undefined,
  };
}

function withoutEmpty(errors: Errors): Errors {
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as Errors;
}

/**
 * Container for step 2. Card values live in this component's state only and, on submit, go to
 * the in-memory cardVault; Redux receives the delivery data and nothing else.
 */
export function CheckoutModal() {
  const dispatch = useAppDispatch();
  const { t } = useI18n();
  const productId = useAppSelector((state) => state.checkout.productId);
  const savedDelivery = useAppSelector((state) => state.checkout.delivery);
  const product = useAppSelector(selectProducts).find((item) => item.id === productId);

  const [card, setCard] = useState<CardFields>(emptyCard);
  const [delivery, setDelivery] = useState<DeliveryDraft>(savedDelivery ?? emptyDelivery);
  const [touched, setTouched] = useState<Partial<Record<FieldName, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const allErrors = withoutEmpty({ ...cardErrors(card), ...validateDelivery(delivery) });
  const visible = (name: FieldName): string | null => {
    const key = submitted || touched[name] ? allErrors[name] : undefined;
    return key ? t(key) : null;
  };
  const touch = (name: FieldName) => () => setTouched((current) => ({ ...current, [name]: true }));

  const brand = detectBrand(card.number);

  function close() {
    cardVault.clear();
    dispatch(cancelCheckout());
  }

  function setCardField(
    name: keyof CardFields,
    format: (raw: string, deleting: boolean) => string,
  ) {
    return (event: ChangeEvent<HTMLInputElement>) => {
      const deleting = (event.nativeEvent as InputEvent).inputType?.startsWith('delete') ?? false;
      setCard((current) => ({ ...current, [name]: format(event.target.value, deleting) }));
    };
  }

  function setDeliveryField(name: keyof DeliveryDraft) {
    return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDelivery((current) => ({ ...current, [name]: event.target.value }));
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);

    const firstInvalid = FIELD_ORDER.find((name) => allErrors[name]);
    if (firstInvalid) {
      formRef.current?.querySelector<HTMLElement>(`[name="${firstInvalid}"]`)?.focus();
      return;
    }

    const [expMonth, expYear] = card.expiry.split('/');
    cardVault.put({
      number: card.number.replace(/\D/g, ''),
      cvc: card.cvc,
      expMonth,
      expYear,
      holder: card.holder.trim(),
    });
    dispatch(
      saveDelivery({
        fullName: delivery.fullName.trim(),
        email: delivery.email.trim(),
        phone: delivery.phone.trim(),
        address: delivery.address.trim(),
        city: delivery.city.trim(),
        region: delivery.region.trim(),
        notes: delivery.notes.trim(),
      }),
    );
  }

  return (
    <Modal titleId="checkout-title" onClose={close}>
      <form className="checkout" ref={formRef} onSubmit={onSubmit} noValidate>
        <header className="checkout__header">
          <h2 className="checkout__title" id="checkout-title">
            {t('Card and delivery')}
          </h2>
          {product && <p className="checkout__product">{product.name}</p>}
        </header>

        <div className="checkout__body">
          <fieldset className="checkout__group">
            <legend className="checkout__legend">{t('Card')}</legend>
            <TextField
              label={t('Card number')}
              name="number"
              value={card.number}
              error={visible('number')}
              onChange={setCardField('number', (raw) => formatCardNumber(raw))}
              onBlur={touch('number')}
              autoComplete="cc-number"
              inputMode="numeric"
              placeholder="1234 5678 9012 3456"
              maxLength={23}
              data-autofocus
              adornment={brand ? <BrandLogo brand={brand} /> : null}
            />
            <div className="checkout__row">
              <TextField
                label={t('Expiry')}
                name="expiry"
                value={card.expiry}
                error={visible('expiry')}
                onChange={setCardField('expiry', (raw, deleting) =>
                  formatExpiry(raw, { deleting }),
                )}
                onBlur={touch('expiry')}
                autoComplete="cc-exp"
                inputMode="numeric"
                placeholder="MM/YY"
                maxLength={5}
              />
              <TextField
                label={t('Security code')}
                name="cvc"
                value={card.cvc}
                error={visible('cvc')}
                onChange={setCardField('cvc', (raw) => raw.replace(/\D/g, '').slice(0, 3))}
                onBlur={touch('cvc')}
                autoComplete="cc-csc"
                inputMode="numeric"
                placeholder="123"
                maxLength={3}
              />
            </div>
            <TextField
              label={t('Name on card')}
              name="holder"
              value={card.holder}
              error={visible('holder')}
              onChange={setCardField('holder', (raw) => raw)}
              onBlur={touch('holder')}
              autoComplete="cc-name"
              maxLength={60}
            />
          </fieldset>

          <fieldset className="checkout__group">
            <legend className="checkout__legend">{t('Delivery')}</legend>
            <TextField
              label={t('Full name')}
              name="fullName"
              value={delivery.fullName}
              error={visible('fullName')}
              onChange={setDeliveryField('fullName')}
              onBlur={touch('fullName')}
              autoComplete="name"
            />
            <TextField
              label={t('Email')}
              name="email"
              type="email"
              value={delivery.email}
              error={visible('email')}
              onChange={setDeliveryField('email')}
              onBlur={touch('email')}
              autoComplete="email"
            />
            <TextField
              label={t('Phone')}
              name="phone"
              type="tel"
              value={delivery.phone}
              error={visible('phone')}
              onChange={setDeliveryField('phone')}
              onBlur={touch('phone')}
              autoComplete="tel"
              inputMode="numeric"
              placeholder="3001234567"
            />
            <TextField
              label={t('Address')}
              name="address"
              value={delivery.address}
              error={visible('address')}
              onChange={setDeliveryField('address')}
              onBlur={touch('address')}
              autoComplete="street-address"
            />
            <div className="checkout__row">
              <TextField
                label={t('City')}
                name="city"
                value={delivery.city}
                error={visible('city')}
                onChange={setDeliveryField('city')}
                onBlur={touch('city')}
                autoComplete="address-level2"
              />
              <TextField
                label={t('Department')}
                name="region"
                value={delivery.region}
                error={visible('region')}
                onChange={setDeliveryField('region')}
                onBlur={touch('region')}
                autoComplete="address-level1"
              />
            </div>
            <TextField
              label={t('Notes (optional)')}
              name="notes"
              value={delivery.notes}
              error={visible('notes')}
              onChange={setDeliveryField('notes')}
              onBlur={touch('notes')}
            />
          </fieldset>
        </div>

        <footer className="checkout__footer">
          <button className="btn btn--secondary" type="button" onClick={close}>
            {t('Cancel')}
          </button>
          <button className="btn btn--primary" type="submit">
            {t('Continue')}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
