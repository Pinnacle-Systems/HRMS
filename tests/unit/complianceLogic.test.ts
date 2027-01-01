import { describe, expect, it } from 'vitest';
import {
  REPORTS,
  currentPeriod,
  headroomText,
  kindsWithoutApproval,
  previousPeriod,
  reasonError,
  registersWithoutApprovedLayout,
  reportFileName,
  reportParams,
  sortHeadroom,
  summarizeHeadroom,
} from '../../src/pages/compliance/logic';
import {
  normalizeFieldCatalog,
  toPolicyFindings,
  toWagePaymentRows,
} from '../../src/services/modules/compliance';

const report = (key: string) => REPORTS.find((r) => r.key === key)!;
const choices = { state: 'TN' as const, year: 2026, month: 4, departmentId: 'd1', date: '2026-04-09' };

const row = (employeeId: string, otHoursUsed: number, status: 'OK' | 'NEAR_LIMIT' | 'EXCEEDED') => ({
  employeeId,
  employeeName: employeeId,
  otHoursUsed,
  limitHours: 16,
  remainingHours: 16 - otHoursUsed,
  status,
});

describe('compliance period', () => {
  it('uses 1-based months and crosses the year going back from January', () => {
    expect(currentPeriod(new Date(2026, 0, 15))).toEqual({ year: 2026, month: 1 });
    expect(previousPeriod({ year: 2026, month: 1 })).toEqual({ year: 2025, month: 12 });
  });
});

describe('overtime headroom', () => {
  const rows = [row('ok', 2, 'OK'), row('over', 21.5, 'EXCEEDED'), row('near', 15, 'NEAR_LIMIT')];

  it('lists the worst first and keeps hours above the limit', () => {
    expect(sortHeadroom(rows).map((r) => r.employeeId)).toEqual(['over', 'near', 'ok']);
    expect(headroomText(rows[1])).toBe('5.5 h over');
    expect(headroomText(rows[2])).toBe('1 h left');
    expect(summarizeHeadroom(rows)).toEqual({ exceeded: 1, near: 1, ok: 1, totalHours: 38.5 });
  });
});

describe('PF / ESI reason', () => {
  it('rejects payment mode and short reasons', () => {
    expect(reasonError('Paid by cash every month')).toMatch(/wages are paid/);
    expect(reasonError('Bank transfer employee')).toMatch(/wages are paid/);
    expect(reasonError('exempt')).toMatch(/at least 10/);
    expect(reasonError('Wages above ceiling, not opted')).toBeNull();
  });
});

describe('approval readiness', () => {
  it('does not count a draft as approved', () => {
    const kinds = kindsWithoutApproval([
      { id: '1', stateCode: 'TN', kind: 'LWF', status: 'APPROVED' },
      { id: '2', stateCode: 'TN', kind: 'MIN_WAGE', status: 'DRAFT' },
    ]).map((k) => k.kind);
    expect(kinds).toContain('MIN_WAGE');
    expect(kinds).not.toContain('LWF');

    const layouts = registersWithoutApprovedLayout([
      { id: '1', stateCode: 'TN', reportType: 'MUSTER_ROLL', title: 't', columns: [], status: 'DRAFT' },
    ]);
    expect(layouts).toHaveLength(3);
  });
});

describe('reports', () => {
  it('never serves sample data as a real report', () => {
    expect(REPORTS.filter((r) => r.endpoint.includes('/sample/'))).toEqual([]);
    expect(report('att-monthly').endpoint).toBe('/compliance/reports/attendance-monthly');
  });

  it('sends only the parameters each report takes', () => {
    expect(reportParams(report('workers'), choices)).toEqual({ state: 'TN' });
    expect(reportParams(report('bonus'), choices)).toEqual({ state: 'TN', year: 2026 });
    expect(reportParams(report('pt-return'), choices)).toEqual({ state: 'TN', year: 2026, month: 4 });
    expect(reportParams(report('att-daily'), choices)).toEqual({ state: 'TN', date: '2026-04-09', departmentId: 'd1' });
    expect(reportParams(report('att-monthly'), choices)).toEqual({
      state: 'TN', year: 2026, month: 4, departmentId: 'd1', view: 'summary', holdRepeated: false,
    });
  });

  it('names files by their period', () => {
    expect(reportFileName(report('bonus'), choices, 'excel')).toBe('bonus-2026-27.xlsx');
    expect(reportFileName(report('pt'), choices, 'pdf')).toBe('pt-2026-04.pdf');
  });
});

describe('compliance response shapes', () => {
  it('reads wage payment status as one object or a list', () => {
    expect(toWagePaymentRows({ status: 'LATE', daysLate: 3 })).toMatchObject([{ status: 'LATE', daysLate: 3, runId: undefined }]);
    expect(toWagePaymentRows([{ runId: 'r1', status: 'OK' }])).toHaveLength(1);
    expect(toWagePaymentRows({})).toEqual([]);
  });

  it('reads the field catalog as a map per register', () => {
    expect(normalizeFieldCatalog({ WAGE_REGISTER: { gross: 'Gross wages' } })).toEqual({
      WAGE_REGISTER: { gross: 'Gross wages' },
    });
  });

  it('reads one policy check object', () => {
    expect(toPolicyFindings({ policyName: 'OT', findings: ['Weekday rate below 2x'] })).toMatchObject([
      { policyName: 'OT', findings: ['Weekday rate below 2x'] },
    ]);
  });
});
