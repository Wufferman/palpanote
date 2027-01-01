import { useMemo } from 'react';
import { describeProgressRow, intensityText } from '../domain/markingText';
import { REGIONS_IN_SEVERAL_VIEWS, progressTable } from '../domain/progress';
import { LAYERS, type Client } from '../domain/types';
import { formatDate, formatShortDate, inlineViewName, markingTextLabels } from '../i18n';
import { useUi } from './context';

/** Progress across sessions: the recorded intensities per place, side by side. Restates recorded data only. */
export function ProgressView({ client }: { client: Client }) {
  const { t, locale } = useUi();
  const table = useMemo(() => progressTable(client.sessions), [client.sessions]);
  const labels = useMemo(() => markingTextLabels(t), [t]);
  const viewName = inlineViewName(t, locale);
  const inSeveral = (id: string) => REGIONS_IN_SEVERAL_VIEWS.has(id);

  return (
    <section className="card" aria-labelledby="progress-title" data-testid="progress">
      <h2 id="progress-title">{t('progress.title')}</h2>
      <p className="help">{t('progress.help', { count: table.sessions.length })}{table.rows.some((r) => r.after.some((v) => v !== null)) && ` ${t('legend.after')}.`}</p>
      {table.rows.length === 0 ? (
        <p data-testid="progress-empty">{t('progress.empty')}</p>
      ) : (
        <div className="progress-scroll" role="region" aria-labelledby="progress-title" tabIndex={0}>
          <table className="progress-table" data-testid="progress-table">
            <thead>
              <tr>
                <th scope="col">{t('progress.place')}</th>
                {table.sessions.map((s) => (
                  <th key={s.id} scope="col" className="progress-date">
                    <abbr title={formatDate(s.date, locale)}>{formatShortDate(s.date, locale)}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            {LAYERS.map((layer) => {
              const rows = table.rows.filter((r) => r.layer === layer);
              if (rows.length === 0) return null;
              return (
                <tbody key={layer}>
                  <tr className="progress-layer">
                    <th scope="colgroup" colSpan={table.sessions.length + 1}>
                      {t(`layer.${layer}`)}
                    </th>
                  </tr>
                  {rows.map((row) => (
                    <tr key={row.key} data-testid="progress-row">
                      <th scope="row">{describeProgressRow(row, labels, viewName, inSeveral)}</th>
                      {row.values.map((v, i) => (
                        <td key={table.sessions[i]!.id} className={v === null ? 'progress-none' : `progress-cell lvl-${v}`}>
                          {v === null ? <span aria-label={t('progress.notMarked')}>–</span> : intensityText(v, row.after[i] ?? null)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </section>
  );
}
