import { useEffect, useRef, useState } from 'react';
import { Printer, Trash2 } from 'lucide-react';
import type { EmployeeProfile } from '../lib/profile';

type Action = 'Add' | 'Delete' | 'Change';
type Field = 'name' | 'address' | 'city' | 'state' | 'zip' | 'phone' | 'email' | 'bankName' | 'accountType' | 'bankAddress' | 'bankCity' | 'bankState' | 'bankZip' | 'routingNumber' | 'accountNumber' | 'signerName' | 'signatureDate';
type Draft = Record<Field, string> & { action: Action; authorized: boolean };

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function createDraft(profile: EmployeeProfile): Draft {
  return {
    name: profile.name, address: '', city: '', state: '', zip: '', phone: '', email: profile.email,
    bankName: '', accountType: '', bankAddress: '', bankCity: '', bankState: '', bankZip: '', routingNumber: '', accountNumber: '',
    signerName: profile.name, signatureDate: today(), action: 'Add', authorized: false,
  };
}

const CONTACT_FIELDS: Array<[Field, string, string?]> = [
  ['name', 'Name'], ['address', 'Address'], ['city', 'City'], ['state', 'State'], ['zip', 'ZIP'], ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'],
];
const BANK_FIELDS: Array<[Field, string, string?]> = [
  ['bankName', 'Bank name'], ['accountType', 'Account name/type'], ['bankAddress', 'Bank address'], ['bankCity', 'City'], ['bankState', 'State'], ['bankZip', 'ZIP'], ['routingNumber', 'Routing number (9 digits)'], ['accountNumber', 'Account number'],
];

function validate(draft: Draft): string {
  const missing = [...CONTACT_FIELDS, ...BANK_FIELDS].find(([key]) => !draft[key].trim());
  if (missing) return `Enter the required ${missing[1].toLowerCase()}.`;
  if (!/^\d{9}$/.test(draft.routingNumber)) return 'Enter a 9-digit bank routing number.';
  if (!/^\S+@\S+\.\S+$/.test(draft.email)) return 'Enter a valid email address.';
  if (!draft.signerName.trim() || !formatPrintDate(draft.signatureDate) || !draft.authorized) {
    return 'Enter the authorized signer name and date, then confirm the authorization.';
  }
  return '';
}

const printDate = new Intl.DateTimeFormat('en-US', { dateStyle: 'long', timeZone: 'UTC' });

function formatPrintDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : printDate.format(date);
}

function PrintValue({ label, value, className }: { label: string; value: string; className?: string }) {
  return <div className={className}>
    <dt>{label}</dt>
    <dd>{value.trim() || 'Not entered'}</dd>
  </div>;
}

function printAddress(street: string, city: string, state: string, zip: string) {
  const stateZip = [state.trim(), zip.trim()].filter(Boolean).join(' ');
  const locality = [city.trim(), stateZip].filter(Boolean).join(', ');
  return [street.trim(), locality].filter(Boolean).join('\n');
}

function ACHPrintDocument({ draft }: { draft: Draft }) {
  return <article className="ach-print-document" aria-labelledby="ach-print-title">
    <header className="ach-print-heading">
      <p>Washington Research Library Consortium</p>
      <h2 id="ach-print-title">ACH Authorization Form</h2>
    </header>
    {validate(draft) && <p className="ach-print-incomplete">Draft: incomplete or unconfirmed</p>}
    <dl className="ach-print-request">
      <PrintValue label="Authorization type" value={draft.action}/>
    </dl>
    <section aria-labelledby="ach-print-contact">
      <h3 id="ach-print-contact">Contact information</h3>
      <dl className="ach-print-grid">
        <PrintValue label="Name" value={draft.name}/>
        <PrintValue label="Phone" value={draft.phone}/>
        <PrintValue label="Address" value={printAddress(draft.address, draft.city, draft.state, draft.zip)}/>
        <PrintValue label="Email" value={draft.email}/>
      </dl>
    </section>
    <section aria-labelledby="ach-print-bank">
      <h3 id="ach-print-bank">Bank information</h3>
      <dl className="ach-print-grid">
        <PrintValue label="Bank name" value={draft.bankName}/>
        <PrintValue label="Account name/type" value={draft.accountType}/>
        <PrintValue label="Bank address" value={printAddress(draft.bankAddress, draft.bankCity, draft.bankState, draft.bankZip)} className="ach-print-full"/>
        <PrintValue label="Routing number" value={draft.routingNumber} className="ach-print-number"/>
        <PrintValue label="Account number" value={draft.accountNumber} className="ach-print-number"/>
      </dl>
    </section>
    <section aria-labelledby="ach-print-authorization">
      <h3 id="ach-print-authorization">Authorization</h3>
      <p className="ach-print-confirmation">{draft.authorized ? 'I confirm the ACH authorization requested above.' : 'Authorization not confirmed.'}</p>
      <dl className="ach-print-grid">
        <PrintValue label="Authorized signer name" value={draft.signerName}/>
        <PrintValue label="Date" value={formatPrintDate(draft.signatureDate)}/>
      </dl>
    </section>
    <footer>Confidential · Contains banking information</footer>
  </article>;
}

function withoutBankInformation(draft: Draft): Draft {
  return {
    ...draft,
    bankName: '', accountType: '', bankAddress: '', bankCity: '', bankState: '', bankZip: '', routingNumber: '', accountNumber: '',
    authorized: false,
  };
}

export function ACHAuthorizationForm({ profile }: { profile: EmployeeProfile }) {
  const [draft, setDraft] = useState(() => createDraft(profile));
  const draftRef = useRef(draft);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    // A page restored by Back/Forward may keep the existing React state.
    const resetRestoredForm = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const next = withoutBankInformation(draftRef.current);
      draftRef.current = next;
      setDraft(next);
      setError('');
      setNotice('');
    };
    window.addEventListener('pageshow', resetRestoredForm);
    return () => window.removeEventListener('pageshow', resetRestoredForm);
  }, []);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    const next = { ...draftRef.current, [key]: value };
    draftRef.current = next;
    setDraft(next);
    setNotice('');
    setError('');
  };

  const clearBankInformation = () => {
    const next = withoutBankInformation(draftRef.current);
    draftRef.current = next;
    setDraft(next);
    setError('');
    setNotice('Bank information cleared.');
  };

  const printForm = () => {
    const validationError = validate(draftRef.current);
    setError(validationError);
    if (validationError) return;
    window.requestAnimationFrame(() => window.print());
  };

  const renderField = ([key, label, type = 'text']: [Field, string, string?], autoComplete?: string) => <label key={key} className="ach-field"><span>{label} <b aria-hidden="true">*</b></span><input type={type} value={draft[key]} onChange={event => update(key, event.target.value)} autoComplete={autoComplete ?? (key === 'name' ? 'name' : key === 'email' ? 'email' : key === 'phone' ? 'tel' : undefined)}/></label>;

  return <div className="deduction-form-area ach-form-area">
    <section className="card deduction-form-card ach-form-card" aria-labelledby="ach-title">
      <div className="deduction-document-heading"><p>WASHINGTON RESEARCH LIBRARY CONSORTIUM</p><h2 id="ach-title">ACH Authorization Form</h2><span>Bank account authorization</span></div>
      <p className="ach-privacy-note">The app does not save ACH drafts. Bank details are cleared when you leave or reload this form.</p>
      <p className="ach-required-note"><span aria-hidden="true">*</span> Required field</p>
      <section className="ach-section" aria-labelledby="ach-action-title">
        <div className="deduction-section-title"><span>01</span><h3 id="ach-action-title">Authorization type</h3></div>
        <fieldset className="ach-actions"><legend>Select one</legend>{(['Add', 'Delete', 'Change'] as const).map(action => <label key={action}><input type="radio" name="ach-action" checked={draft.action === action} onChange={() => update('action', action)}/>{action}</label>)}</fieldset>
      </section>
      <section className="ach-section" aria-labelledby="ach-contact-title">
        <div className="deduction-section-title"><span>02</span><h3 id="ach-contact-title">Contact Information</h3></div>
        <div className="ach-fields">{CONTACT_FIELDS.map(field => renderField(field))}</div>
      </section>
      <section className="ach-section" aria-labelledby="ach-bank-title">
        <div className="deduction-section-title"><span>03</span><h3 id="ach-bank-title">Bank information</h3><button type="button" className="btn secondary ach-clear-button" onClick={clearBankInformation}><Trash2 size={14}/>Clear bank info</button></div>
        <div className="ach-fields">{BANK_FIELDS.map(field => renderField(field, 'off'))}</div>
      </section>
      <section className="ach-section" aria-labelledby="ach-signature-title">
        <div className="deduction-section-title"><span>04</span><h3 id="ach-signature-title">Authorization</h3></div>
        <label className="checkline ach-confirm"><input type="checkbox" checked={draft.authorized} onChange={event => update('authorized', event.target.checked)}/><span>I confirm the ACH authorization requested above.</span></label>
        <div className="ach-fields ach-signer-fields">
          <label className="ach-field"><span>Authorized signer name <b aria-hidden="true">*</b></span><input value={draft.signerName} onChange={event => update('signerName', event.target.value)} autoComplete="name"/></label>
          <label className="ach-field"><span>Date <b aria-hidden="true">*</b></span><input type="date" value={draft.signatureDate} onChange={event => update('signatureDate', event.target.value)}/></label>
        </div>
      </section>
      {error && <p role="alert" className="error ach-error">{error}</p>}{notice && <p role="status" className="ach-error">{notice}</p>}
      <div className="deduction-form-footer"><span>Printed copies and saved PDFs contain your bank details.</span><button className="btn primary deduction-print-button" type="button" onClick={printForm}><Printer size={16}/>Print / Save as PDF</button></div>
    </section>
    <ACHPrintDocument draft={draft}/>
  </div>;
}
