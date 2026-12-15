import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../../common/Modal.jsx';

export function BrandOperatingRulesPanel({ brandCode, rules = [], selectedDate }) {
  const [selectedRule, setSelectedRule] = useState(null);

  return (
    <section
      aria-label={`Operating rules for ${brandCode}`}
      className="rounded-lg border border-border bg-surface p-4 shadow-xs"
    >
      <h2 className="mb-3 text-[14.5px] font-semibold text-content">
        Operating rules ({brandCode})
      </h2>

      {rules.length === 0 ? (
        <div className="rounded border border-dashed border-border bg-surface-muted/40 px-4 py-6 text-center text-xs text-content-secondary">
          No operating rules configured for {brandCode}.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[12.5px]">
            <thead className="border-b border-border text-[11.5px] font-medium text-content-secondary">
              <tr>
                <th className="pb-2 pr-3">Process</th>
                <th className="pb-2 pr-3">Operating days</th>
                <th className="pb-2 pr-3">Minimum staffing</th>
                <th className="pb-2">Holiday policy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rules.map((rule) => (
                <tr
                  key={rule.bpId}
                  onClick={() => setSelectedRule(rule)}
                  className="cursor-pointer transition-colors hover:bg-surface-muted/50"
                >
                  <td className="py-2.5 pr-3 font-semibold text-content">
                    {rule.processName}{' '}
                    <span className="font-normal text-content-muted">({rule.processCode})</span>
                  </td>
                  <td className="py-2.5 pr-3 text-content">{rule.operatingDaysLabel}</td>
                  <td className="py-2.5 pr-3 text-content">
                    <span className="font-semibold">{rule.effectiveMinStaff}</span>
                    {rule.overrideNote ? (
                      <span className="ml-1 text-[11px] text-content-muted">
                        ({rule.overrideNote})
                      </span>
                    ) : rule.hasVariations ? (
                      <span className="ml-1 text-[11px] text-content-muted">(varies)</span>
                    ) : null}
                  </td>
                  <td className="py-2.5 text-content-secondary">{rule.holidayPolicyLabel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal
        open={Boolean(selectedRule)}
        title={selectedRule ? `${selectedRule.processName} (${selectedRule.processCode}) — Operating Rule` : ''}
        onClose={() => setSelectedRule(null)}
        maxWidthClass="max-w-lg"
      >
        {selectedRule && (
          <div className="space-y-3 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-md border border-border bg-surface-muted/50 p-3">
              <div>
                <dt className="text-content-muted">Calendar source</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.calendarSource}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Calendar name</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.calendarName}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Operating days</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.operatingDaysLabel}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Holiday policy</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.holidayPolicyLabel}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Default min. staffing</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.defaultMinStaff}</dd>
              </div>
              <div>
                <dt className="text-content-muted">Effective on {selectedDate}</dt>
                <dd className="mt-0.5 font-semibold text-content">
                  {selectedRule.effectiveMinStaff}
                  {selectedRule.overrideNote ? ` (${selectedRule.overrideNote})` : ''}
                </dd>
              </div>
              <div>
                <dt className="text-content-muted">Assignment mode</dt>
                <dd className="mt-0.5 font-medium text-content">
                  {selectedRule.assignmentMode === 'fixed'
                    ? `Fixed (${selectedRule.shiftStart}–${selectedRule.shiftEnd})`
                    : 'Flexible'}
                </dd>
              </div>
              <div>
                <dt className="text-content-muted">Effort</dt>
                <dd className="mt-0.5 font-medium text-content">{selectedRule.effortMinutes} min</dd>
              </div>
            </dl>

            <p className="text-[11px] text-content-muted">
              Precedence: Date override &gt; Holiday rule &gt; Weekday rule. Staffing: Date override &gt; Weekday override &gt; Default.
            </p>

            <div className="flex items-center justify-between border-t border-border pt-3">
              <Link
                to="/app/rules"
                className="font-medium text-brand hover:underline"
              >
                Manage rules in Working Rules →
              </Link>
              <button
                type="button"
                onClick={() => setSelectedRule(null)}
                className="rounded-md border border-border-strong bg-surface px-3 py-1.5 font-medium text-content hover:bg-surface-muted"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
