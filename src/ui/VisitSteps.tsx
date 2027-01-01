import type { MessageKey } from '../i18n';
import { useUi } from './context';

/** Today's session follows the visit. The steps only group the fields: none is required, and any can be opened at any time. */
export const VISIT_STEPS = ['before', 'chart', 'after'] as const;
export type VisitStep = (typeof VISIT_STEPS)[number];

export const stepLabel = (step: VisitStep): MessageKey => `visit.${step}`;

export function VisitSteps({ step, onStep }: { step: VisitStep; onStep: (step: VisitStep) => void }) {
  const { t } = useUi();
  return (
    <nav className="visit-steps" aria-label={t('visit.label')} data-testid="visit-steps">
      {VISIT_STEPS.map((s, i) => (
        <button key={s} type="button" className={s === step ? 'visit-step visit-step-on' : 'visit-step'} aria-current={s === step ? 'step' : undefined} onClick={() => onStep(s)} data-testid={`step-${s}`}>
          <span className="visit-step-number">{i + 1}</span> {t(stepLabel(s))}
        </button>
      ))}
    </nav>
  );
}
