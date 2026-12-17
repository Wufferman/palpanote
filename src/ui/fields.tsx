import { useId, type ReactNode } from 'react';
import { TRI_STATES, type TriState } from '../domain/types';
import { SCHEMA_LIMITS } from '../domain/validate';
import { useUi } from './context';

export function TriStateField({ label, value, onChange, disabled }: { label: string; value: TriState; onChange: (v: TriState) => void; disabled?: boolean }) {
  const { t } = useUi();
  const name = useId();
  return (
    <fieldset className="tri">
      <legend>{label}</legend>
      <div className="segmented">
        {TRI_STATES.map((option) => (
          <label key={option} className={value === option ? 'seg seg-on' : 'seg'}>
            <input type="radio" name={name} value={option} checked={value === option} disabled={disabled} onChange={() => onChange(option)} />
            <span>{t(`tri.${option}`)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function TextArea({ label, value, onChange, rows = 3, help, id }: { label: string; value: string; onChange: (v: string) => void; rows?: number; help?: ReactNode; id?: string }) {
  const auto = useId();
  const fieldId = id ?? auto;
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <textarea id={fieldId} rows={rows} value={value} maxLength={SCHEMA_LIMITS.longText} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck />
      {help && <p className="help">{help}</p>}
    </div>
  );
}

/** Read-only text, always rendered as plain text (never as HTML). */
export function ReadOnlyText({ label, value }: { label: string; value: string }) {
  const { t } = useUi();
  return (
    <div className="ro-field">
      <div className="ro-label">{label}</div>
      <div className="ro-value">{value.trim() ? value : t('session.empty')}</div>
    </div>
  );
}
