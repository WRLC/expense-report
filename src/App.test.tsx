import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from './App';
import { notifyAppUpdateAvailable, setApplyAppUpdate } from './lib/pwaUpdate';

beforeEach(() => { localStorage.clear(); window.history.replaceState({}, '', window.location.pathname); });
afterEach(() => { cleanup(); window.history.replaceState({}, '', window.location.pathname); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('expense report form', () => {
  it('shows the WRLC logo in the header', () => {
    render(<App />);
    expect(screen.getByRole('img', { name: 'WRLC logo' })).toHaveAttribute('src', expect.stringContaining('wrlc-logo-7.png'));
  });

  it('keeps trip backup tools on the Settings page', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Restore reports' })).not.toBeInTheDocument();
    expect(screen.queryByText('Your report stays on this device')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Restore reports' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Export reports' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear report data' })).toBeInTheDocument();
    expect(screen.getByText('Your report stays on this device')).toBeInTheDocument();
  });

  it('saves the selected appearance theme on this device', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    expect(screen.getByRole('radio', { name: /Colorful/ })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /Light/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /Dark/ }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('dark'));
    expect(localStorage.getItem('wrlc-expense-report:theme:v1')).toBe('dark');
    fireEvent.click(screen.getByRole('radio', { name: /Colorful/ }));
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('colorful'));
    expect(localStorage.getItem('wrlc-expense-report:theme:v1')).toBe('colorful');
  });

  it('syncs employee details between Settings and trip reports', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Taylor Staff' } });
    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: 'taylor@example.org' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save and sync employee information' }));
    await waitFor(() => expect(JSON.parse(localStorage.getItem('wrlc-expense-report-profile-v1')!).name).toBe('Taylor Staff'));
    fireEvent.click(screen.getByRole('button', { name: /Expense report/ }));
    await waitFor(() => expect(screen.getByLabelText('Employee name')).toHaveValue('Taylor Staff'));
    await waitFor(() => expect(screen.getByLabelText('Employee email')).toHaveValue('taylor@example.org'));
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Morgan Staff' } });
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    expect(screen.getByLabelText('Your name')).toHaveValue('Morgan Staff');
    expect(screen.getByLabelText('Your email')).toHaveValue('taylor@example.org');
    fireEvent.click(screen.getByRole('button', { name: /Expense report/ }));
    fireEvent.click(screen.getByRole('button', { name: 'New report' }));
    expect(screen.getByLabelText('Employee name')).toHaveValue('Morgan Staff');
    expect(screen.getByLabelText('Employee email')).toHaveValue('taylor@example.org');
  });

  it('saves employee details to Settings when the employee section is completed', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Morgan Staff' } });
    fireEvent.change(screen.getByLabelText('Employee email'), { target: { value: 'morgan@example.org' } });
    await waitFor(() => expect(JSON.parse(localStorage.getItem('wrlc-expense-report-profile-v1')!).email).toBe('morgan@example.org'));
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    expect(screen.getByLabelText('Your name')).toHaveValue('Morgan Staff');
    expect(screen.getByLabelText('Your email')).toHaveValue('morgan@example.org');
  });

  it('starts with three rows and adds another row', () => {
    render(<App />);
    expect(document.querySelectorAll('.expense-row')).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: /Add expense/ }));
    expect(document.querySelectorAll('.expense-row')).toHaveLength(4);
  });

  it('offers a rear camera capture input for receipts', () => {
    render(<App />);
    const camera = document.querySelector<HTMLInputElement>('input[capture="environment"]');
    expect(camera).toHaveAttribute('accept', 'image/*');
    expect(screen.getAllByRole('button', { name: /Take photo of receipt/ })).toHaveLength(3);
    expect(document.querySelectorAll('.receipt-actions')).toHaveLength(3);
    expect(screen.getByRole('link', { name: 'Staff homepage' }).querySelector('svg')).toBeInTheDocument();
  });

  it('updates the report ID from the submitted date and last name', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Taylor Alex Shields' } });
    fireEvent.change(screen.getByLabelText('Date submitted'), { target: { value: '2026-11-04' } });
    expect(document.querySelector('.report-tag')).toHaveTextContent('WR-2026-11-04-Shields');
  });

  it('restores an attached receipt after the form is mounted again', async () => {
    const file = new File(['image bytes'], 'receipt.png', { type: 'image/png' });
    const first = render(<App />);
    fireEvent.change(first.container.querySelector<HTMLInputElement>('.expense-row input[type="file"]')!, { target: { files: [file] } });
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/saved on this device/i));
    await new Promise(resolve => window.setTimeout(resolve, 450));
    first.unmount();
    render(<App />);
    await waitFor(() => expect(screen.getByText('receipt.png')).toBeInTheDocument());
  });

  it('deletes an expense with an undo action', () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete expense' })[0]);
    expect(document.querySelectorAll('.expense-row')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(document.querySelectorAll('.expense-row')).toHaveLength(3);
  });

  it('saves and restores trip data from Settings', () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText('Report name'), { target: { value: 'Annual meeting' } });
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Save reports' }));
    fireEvent.click(screen.getByRole('button', { name: /Expense report/ }));
    fireEvent.change(screen.getByLabelText('Report name'), { target: { value: 'Changed report' } });
    fireEvent.click(screen.getByRole('button', { name: /Settings/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Restore reports' }));
    fireEvent.click(screen.getByRole('button', { name: /Expense report/ }));
    expect(screen.getByLabelText('Report name')).toHaveValue('Annual meeting');
  });

  it('keeps named trips separate when switching between them', () => {
    render(<App />);
    expect(screen.queryByLabelText('Current report')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Report name'), { target: { value: 'Conference' } });
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Taylor Staff' } });
    fireEvent.click(screen.getByRole('button', { name: 'New report' }));
    const selector = screen.getByLabelText('Current report') as HTMLSelectElement;
    fireEvent.change(screen.getByLabelText('Report name'), { target: { value: 'Site visit' } });
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Morgan Staff' } });
    fireEvent.change(selector, { target: { value: [...selector.options].find(option => option.text === 'Conference')!.value } });
    expect(screen.getByLabelText('Report name')).toHaveValue('Conference');
    expect(screen.getByLabelText('Employee name')).toHaveValue('Morgan Staff');
  });

  it('sorts expense rows chronologically', () => {
    render(<App />);
    const dates = document.querySelectorAll<HTMLInputElement>('.expense-row input[type="date"]');
    fireEvent.change(dates[0], { target: { value: '2026-11-06' } });
    fireEvent.change(dates[1], { target: { value: '2026-11-02' } });
    fireEvent.click(screen.getByRole('button', { name: /Sort by date/ }));
    const sorted = document.querySelectorAll<HTMLInputElement>('.expense-row input[type="date"]');
    expect(sorted[0].value).toBe('2026-11-02');
    expect(sorted[1].value).toBe('2026-11-06');
  });

  it('opens Gmail with a prepared draft and downloads the PDF', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const gmailTab = { opener: window, location: { href: '' }, close: vi.fn() };
    const open = vi.spyOn(window, 'open').mockReturnValue(gmailTab as unknown as Window);
    render(<App />);
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Taylor Staff' } });
    fireEvent.change(screen.getByLabelText('Employee email'), { target: { value: 'taylor@example.org' } });
    const row = document.querySelector('.expense-row')!;
    fireEvent.change(row.querySelector('input[type="date"]')!, { target: { value: '2026-11-04' } });
    fireEvent.change(row.querySelector('input[placeholder="e.g. Train to annual meeting"]')!, { target: { value: 'Train to conference' } });
    fireEvent.change(row.querySelector('select')!, { target: { value: 'Travel' } });
    fireEvent.change(row.querySelector('input[inputmode="decimal"]')!, { target: { value: '19.50' } });
    fireEvent.click(screen.getByLabelText('I certify that the information entered in this expense report is complete and accurate.'));
    fireEvent.click(screen.getByRole('button', { name: 'Submit report' }));
    await waitFor(() => expect(gmailTab.location.href).toContain('https://mail.google.com/mail/'));
    const gmailUrl = new URL(gmailTab.location.href);
    expect(gmailUrl.searchParams.get('to')).toBe('shields@wrlc.org');
    expect(gmailUrl.searchParams.get('cc')).toBe('taylor@example.org');
    expect(gmailUrl.searchParams.get('su')).toContain('WRLC Expense Report');
    expect(gmailUrl.searchParams.get('body')).toContain('taylor@example.org');
    expect(open).toHaveBeenCalledOnce();
    expect(create).toHaveBeenCalledOnce();
    expect(screen.getByRole('status')).toHaveTextContent(/Submission email prepared.*Attach the downloaded PDF/i);
    expect(screen.getByRole('link', { name: 'Download PDF now' })).toBeInTheDocument();
  });

  it('shares the generated PDF with suggested subject and message', async () => {
    const canShare = vi.fn().mockReturnValue(true);
    const share = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { ...navigator, canShare, share });
    render(<App />);
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Taylor Staff' } });
    fireEvent.change(screen.getByLabelText('Employee email'), { target: { value: 'taylor@example.org' } });
    const row = document.querySelector('.expense-row')!;
    fireEvent.change(row.querySelector('input[type="date"]')!, { target: { value: '2026-11-04' } });
    fireEvent.change(row.querySelector('input[placeholder="e.g. Train to annual meeting"]')!, { target: { value: 'Train to conference' } });
    fireEvent.change(row.querySelector('select')!, { target: { value: 'Travel' } });
    fireEvent.change(row.querySelector('input[inputmode="decimal"]')!, { target: { value: '19.50' } });
    fireEvent.click(screen.getByLabelText('I certify that the information entered in this expense report is complete and accurate.'));
    fireEvent.click(screen.getByRole('button', { name: 'Other Options' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Other Options' })).getByRole('button', { name: 'Share PDF' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    const shareData = share.mock.calls[0][0];
    expect(canShare).toHaveBeenCalledOnce();
    expect(shareData.files[0]).toMatchObject({ name: 'Taylor-Staff-Report-Expense-Report.pdf', type: 'application/pdf' });
    expect(shareData.title).toContain('WRLC Expense Report');
    expect(shareData.text).toContain('taylor@example.org');
    expect(screen.getByRole('status')).toHaveTextContent(/Choose an email app and add the recipient/i);
  });

  it('generates and downloads a report PDF after validation', async () => {
    const create = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<App />);
    fireEvent.change(screen.getByLabelText('Employee name'), { target: { value: 'Taylor Staff' } });
    fireEvent.change(screen.getByLabelText('Employee email'), { target: { value: 'taylor@example.org' } });
    const row = document.querySelector('.expense-row')!;
    fireEvent.change(row.querySelector('input[type="date"]')!, { target: { value: '2026-11-04' } });
    fireEvent.change(row.querySelector('input[placeholder="e.g. Train to annual meeting"]')!, { target: { value: 'Train to conference' } });
    fireEvent.change(row.querySelector('select')!, { target: { value: 'Travel' } });
    fireEvent.change(row.querySelector('input[inputmode="decimal"]')!, { target: { value: '19.50' } });
    fireEvent.click(screen.getByLabelText('I certify that the information entered in this expense report is complete and accurate.'));
    fireEvent.click(screen.getByRole('button', { name: 'Other Options' }));
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Other Options' })).getByRole('button', { name: 'Download PDF' }));
    await waitFor(() => expect(screen.getByText(/receipt files included in the PDF/)).toBeInTheDocument());
    expect(create).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    const fallbackDownload = screen.getByRole('link', { name: 'Download PDF now' });
    expect(fallbackDownload).toHaveAttribute('href', 'blob:test');
    expect(fallbackDownload).toHaveAttribute('download', 'Taylor-Staff-Report-Expense-Report.pdf');
  });
});

describe('ACH authorization privacy', () => {
  const legacyKey = 'wrlc-expense-report:ach-authorization:v1';
  const openAch = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Forms' }));
    fireEvent.click(screen.getByRole('button', { name: /ACH Authorization/ }));
    const editor = within(screen.getByRole('region', { name: 'ACH Authorization Form' }));
    return within(editor.getByRole('region', { name: 'Bank information' }));
  };
  const bankValues = ['Sample Bank', 'Checking', '101 Example St', 'Test City', 'MD', '20000', '012345678', '000999000123'];

  it('removes the old ACH draft at app startup and if an old tab writes it again', () => {
    const oldDraft = JSON.stringify({ bankName: 'Old bank', accountNumber: '12345', authorized: true });
    localStorage.setItem(legacyKey, oldDraft);
    localStorage.setItem('unrelated-draft', 'keep');
    render(<App />);
    expect(localStorage.getItem(legacyKey)).toBeNull();
    expect(localStorage.getItem('unrelated-draft')).toBe('keep');
    localStorage.setItem(legacyKey, oldDraft);
    fireEvent(window, new StorageEvent('storage', { key: legacyKey, newValue: oldDraft, storageArea: localStorage }));
    expect(localStorage.getItem(legacyKey)).toBeNull();
    const bank = openAch();
    for (const field of bank.getAllByRole('textbox')) expect(field).toHaveValue('');
    expect(screen.getByRole('checkbox', { name: /confirm the ACH/ })).not.toBeChecked();
  });

  it('keeps entered details in memory for printing, but not after leaving the form', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(screen.getByLabelText(/Account number/)).toHaveValue(bankValues[7]);
      const printable = document.querySelector('.ach-print-document')!;
      expect(printable.querySelector('input, select, textarea, button')).toBeNull();
      for (const text of ['Change', '25 Sample Rd', 'Test Town, VA 20123', 'employee@example.org', 'Test City, MD 20000', bankValues[6], bankValues[7], 'Employee Example', 'November 30, 2026', 'I confirm the ACH authorization requested above.']) {
        expect(printable).toHaveTextContent(text);
      }
      expect(printable).not.toHaveTextContent('Draft: incomplete or unconfirmed');
    });
    const write = vi.spyOn(Storage.prototype, 'setItem');
    render(<App />);
    const bank = openAch();
    bank.getAllByRole('textbox').forEach((field, i) => {
      expect(field).toHaveAttribute('autocomplete', 'off');
      fireEvent.change(field, { target: { value: bankValues[i] } });
    });
    const editor = within(screen.getByRole('region', { name: 'ACH Authorization Form' }));
    const contact = within(editor.getByRole('region', { name: 'Contact Information' }));
    ['Employee Example', '25 Sample Rd', 'Test Town', 'VA', '20123', '555-0100', 'employee@example.org'].forEach((value, i) => {
      fireEvent.change(contact.getAllByRole('textbox')[i], { target: { value } });
    });
    fireEvent.change(screen.getByLabelText(/Authorized signer name/), { target: { value: 'Employee Example' } });
    fireEvent.change(screen.getByLabelText(/^Date/), { target: { value: '2026-11-30' } });
    fireEvent.click(screen.getByRole('radio', { name: 'Change' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /confirm the ACH/ }));
    fireEvent.click(screen.getByRole('button', { name: /Print \/ Save as PDF/ }));
    await waitFor(() => expect(print).toHaveBeenCalledOnce());
    expect(localStorage.getItem(legacyKey)).toBeNull();
    expect(write.mock.calls.some(([, serialized]) => bankValues.some(value => serialized.includes(value)))).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: /Payroll Deductions/ }));
    const reopened = openAch();
    for (const field of reopened.getAllByRole('textbox')) expect(field).toHaveValue('');
    expect(screen.getByRole('checkbox', { name: /confirm the ACH/ })).not.toBeChecked();
  });

  it('clears bank information manually and on a Back/Forward cache restore', () => {
    render(<App />);
    const bank = openAch();
    const account = bank.getByLabelText(/Account number/);
    const authorization = screen.getByRole('checkbox', { name: /confirm the ACH/ });
    fireEvent.change(account, { target: { value: '999000123' } });
    fireEvent.click(authorization);
    fireEvent.click(bank.getByRole('button', { name: /Clear bank info/ }));
    expect(account).toHaveValue('');
    expect(authorization).not.toBeChecked();
    fireEvent.change(account, { target: { value: '999001234' } });
    fireEvent.click(authorization);
    fireEvent(window, new PageTransitionEvent('pageshow', { persisted: true }));
    expect(account).toHaveValue('');
    expect(authorization).not.toBeChecked();
    const printable = document.querySelector('.ach-print-document')!;
    expect(printable).not.toHaveTextContent('999001234');
    expect(printable).toHaveTextContent('Draft: incomplete or unconfirmed');
    expect(printable).toHaveTextContent('Authorization not confirmed.');
  });
});

it('shows pending app updates both during a session and on mount, and applies one on request', async () => {
  const applyUpdate = vi.fn().mockResolvedValue(undefined);
  setApplyAppUpdate(applyUpdate);
  const first = render(<App />);
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  expect(screen.getByText('You are using the latest version.')).toBeInTheDocument();
  act(() => notifyAppUpdateAvailable());
  expect(screen.getByText('A new version is ready.')).toBeInTheDocument();
  first.unmount();

  render(<App />);
  expect(screen.getByText('A new version is ready.')).toBeInTheDocument();
  await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Update' })));
  expect(applyUpdate).toHaveBeenCalledExactlyOnceWith(true);
});
