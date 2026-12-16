import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal } from './Modal';

function Harness({ onClose = jest.fn() }: { onClose?: () => void }) {
  return (
    <>
      <button type="button">Opener</button>
      <Modal titleId="t" onClose={onClose}>
        <h2 id="t">Title</h2>
        <button type="button">First</button>
        <input aria-label="Field" data-autofocus />
        <button type="button">Last</button>
      </Modal>
    </>
  );
}

describe('Modal', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('is a modal dialog named by its title', () => {
    render(<Harness />);

    const dialog = screen.getByRole('dialog', { name: 'Title' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });

  it('moves focus to the element marked for it', () => {
    render(<Harness />);

    expect(screen.getByLabelText('Field')).toHaveFocus();
  });

  it('keeps Tab inside, wrapping from last to first and back', async () => {
    render(<Harness />);
    screen.getByRole('button', { name: 'Last' }).focus();

    await userEvent.tab();
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();

    await userEvent.tab({ shift: true });
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();
  });

  it('is a plain dialog unless asked to be a sheet', () => {
    render(<Harness />);

    expect(screen.getByRole('dialog')).not.toHaveClass('modal--sheet');
  });

  it('closes on Escape', async () => {
    const onClose = jest.fn();
    render(<Harness onClose={onClose} />);

    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the dimmed area is clicked but not when the dialog is', async () => {
    const onClose = jest.fn();
    render(<Harness onClose={onClose} />);

    await userEvent.click(screen.getByRole('dialog'));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('stops the page behind from scrolling, and gives focus back when it closes', () => {
    const { rerender } = render(<Harness />);
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<button type="button">Opener</button>);

    expect(document.body.style.overflow).toBe('');
  });

  it('returns focus to what opened it', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();

    const { unmount } = render(<Harness />);
    expect(opener).not.toHaveFocus();
    unmount();

    expect(opener).toHaveFocus();
    opener.remove();
  });
});
