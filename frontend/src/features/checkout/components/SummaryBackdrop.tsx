import { formatMoney } from '../../../shared/lib/money';
import { Modal } from '../../../shared/ui/Modal';
import type { DeliveryDraft } from '../checkoutSlice';
import type { Transaction } from '../types';
import './summary.css';

interface Props {
  transaction: Transaction;
  /** Shown on the product line; a generic label stands in until the catalogue is known. */
  productName?: string;
  delivery: DeliveryDraft | null;
  onCancel: () => void;
  /** Starts the payment. Without it the button stays disabled. */
  onPay?: () => void;
}

/** Presentational: the amounts the server computed, where it goes, and the Pay button. */
export function SummaryBackdrop({ transaction, productName, delivery, onCancel, onPay }: Props) {
  const { amounts, currency, quantity } = transaction;
  const money = (cents: number) => formatMoney(cents, currency);
  const product = productName ?? 'Product';

  return (
    <Modal titleId="summary-title" variant="sheet" onClose={onCancel}>
      <div className="summary">
        <header className="summary__header">
          <h2 className="summary__title" id="summary-title">
            Order summary
          </h2>
        </header>

        <div className="summary__body">
          <dl className="summary__rows">
            <Row
              label={quantity > 1 ? `${product} × ${quantity}` : product}
              value={money(amounts.productCents)}
            />
            <Row label="Base fee" value={money(amounts.baseFeeCents)} />
            <Row label="Delivery" value={money(amounts.deliveryFeeCents)} />
            <Row label="Total" value={money(amounts.totalCents)} total />
          </dl>

          {delivery && (
            <div className="summary__place">
              <p className="summary__kicker">Deliver to</p>
              <p className="summary__strong">{delivery.fullName}</p>
              <p>{`${delivery.address}, ${delivery.city}, ${delivery.region}`}</p>
            </div>
          )}
        </div>

        <footer className="summary__footer">
          <button className="btn btn--secondary" type="button" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn btn--primary" type="button" disabled={!onPay} onClick={onPay}>
            {`Pay ${money(amounts.totalCents)}`}
          </button>
        </footer>
      </div>
    </Modal>
  );
}

function Row({ label, value, total = false }: { label: string; value: string; total?: boolean }) {
  return (
    <div className={`summary__row${total ? ' summary__row--total' : ''}`}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
