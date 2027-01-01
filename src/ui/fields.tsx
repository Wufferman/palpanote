import { useId, useRef, type ReactNode } from 'react';
import { appendLine } from '../domain/markingText';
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

interface TextAreaProps {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
  help?: ReactNode;
  id?: string;
  /** The clinic's quick texts for this field (from the brand). */
  quick?: string[];
}

export function TextArea({ label, value, onChange, rows = 3, help, id, quick = [] }: TextAreaProps) {
  const { t } = useUi();
  const auto = useId();
  const fieldId = id ?? auto;
  const ref = useRef<HTMLTextAreaElement>(null);
  return (
    <div className="field">
      <label htmlFor={fieldId}>{label}</label>
      <textarea ref={ref} id={fieldId} rows={rows} value={value} maxLength={SCHEMA_LIMITS.longText} onChange={(e) => onChange(e.target.value)} autoComplete="off" spellCheck />
      {quick.length > 0 && (
        <div className="quick-texts" role="group" aria-label={t('quick.label', { field: label })} data-testid={`quick-${fieldId}`}>
          {quick.map((text) => (
            <button
              key={text}
              type="button"
              className="chip"
              title={text}
              onClick={() => {
                onChange(appendLine(value, text).slice(0, SCHEMA_LIMITS.longText));
                // Back to the text, with the cursor at the end, to go on writing.
                requestAnimationFrame(() => {
                  const el = ref.current;
                  if (!el) return;
                  el.focus({ preventScroll: true });
                  el.setSelectionRange(el.value.length, el.value.length);
                });
              }}
            >
              + {text}
            </button>
          ))}
        </div>
      )}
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
