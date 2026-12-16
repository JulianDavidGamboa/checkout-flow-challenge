import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ConsentChecks } from './ConsentChecks';

function renderChecks(props: Partial<Parameters<typeof ConsentChecks>[0]> = {}) {
  const onTermsChange = jest.fn();
  const onPersonalDataChange = jest.fn();
  render(
    <ConsentChecks
      termsUrl="https://docs.test/terms.pdf"
      personalDataUrl="https://docs.test/data.pdf"
      termsChecked={false}
      personalDataChecked={false}
      onTermsChange={onTermsChange}
      onPersonalDataChange={onPersonalDataChange}
      {...props}
    />,
  );
  return { onTermsChange, onPersonalDataChange };
}

describe('ConsentChecks', () => {
  it('offers the two acceptances, unchecked', () => {
    renderChecks();

    expect(screen.getByRole('checkbox', { name: /terms and conditions/i })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /personal data/i })).not.toBeChecked();
  });

  it('links each one to its document, opening a new tab safely', () => {
    renderChecks();

    const terms = screen.getByRole('link', { name: /terms and conditions/i });
    const data = screen.getByRole('link', { name: /personal data/i });
    expect(terms).toHaveAttribute('href', 'https://docs.test/terms.pdf');
    expect(data).toHaveAttribute('href', 'https://docs.test/data.pdf');
    for (const link of [terms, data]) {
      expect(link).toHaveAttribute('target', '_blank');
      expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
      expect(link).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    }
  });

  it.each([
    ['javascript:', 'javascript:alert(1)'],
    ['data:', 'data:text/html,<script>alert(1)</script>'],
    ['relative', '/steal'],
    ['garbage', 'not a url'],
  ])('shows the text without a link when the document URL is %s', (_name, url) => {
    renderChecks({ termsUrl: url, personalDataUrl: url });

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /terms and conditions/i })).toBeInTheDocument();
  });

  it('reports each change on its own', async () => {
    const { onTermsChange, onPersonalDataChange } = renderChecks();

    await userEvent.click(screen.getByRole('checkbox', { name: /terms and conditions/i }));
    expect(onTermsChange).toHaveBeenCalledWith(true);
    expect(onPersonalDataChange).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('checkbox', { name: /personal data/i }));
    expect(onPersonalDataChange).toHaveBeenCalledWith(true);
  });

  it('shows what is already accepted', () => {
    renderChecks({ termsChecked: true });

    expect(screen.getByRole('checkbox', { name: /terms and conditions/i })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /personal data/i })).not.toBeChecked();
  });

  it('does not tick the box when the link is followed', async () => {
    const { onTermsChange } = renderChecks();
    const link = screen.getByRole('link', { name: /terms and conditions/i });
    link.addEventListener('click', (event) => event.preventDefault());

    await userEvent.click(link);

    expect(onTermsChange).not.toHaveBeenCalled();
  });
});
