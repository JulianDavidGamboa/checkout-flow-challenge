import { useId } from 'react';
import type { ChangeEvent, InputHTMLAttributes, ReactNode } from 'react';

interface Props extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'id' | 'value' | 'children'
> {
  label: string;
  value: string;
  error?: string | null;
  /** Something shown inside the field's right edge, such as the card brand. */
  adornment?: ReactNode;
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

/** A visible label, the error tied to the input for screen readers, and a 44px target. */
export function TextField({ label, value, error, adornment, onChange, ...input }: Props) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={`field${error ? ' field--error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <div className="field__control">
        <input
          {...input}
          id={id}
          className="field__input"
          value={value}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
        />
        {adornment && <span className="field__adornment">{adornment}</span>}
      </div>
      {error && (
        <p className="field__error" id={errorId}>
          {error}
        </p>
      )}
    </div>
  );
}
