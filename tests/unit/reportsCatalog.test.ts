import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ALL_REPORTS,
  SOURCES,
  canSee,
  missingInput,
  runLeaveExport,
  type Filters,
} from '../../src/pages/reports/catalog';
import { REPORTS } from '../../src/pages/compliance/logic';
import { employeeService } from '../../src/services/modules/employees';
import { attendanceService } from '../../src/services/modules/attendance';
import { leaveService } from '../../src/services/modules/leave';
import { statutoryReportsService } from '../../src/services/modules/payroll-services/statutoryReports';
import { apiService } from '../../src/services/api/api.config';

const filters: Filters = {
  year: 2026, month: 4, from: '2026-04-01', to: '2026-04-30',
  departmentId: '', employeeId: '', state: 'TN',
};
const report = (id: string) => ALL_REPORTS.find((r) => r.id === id)!;

describe('reports catalog', () => {
  beforeEach(() => vi.restoreAllMocks());

  it('has unique ids, and every row can be downloaded or opened', () => {
    expect(new Set(ALL_REPORTS.map((r) => r.id)).size).toBe(ALL_REPORTS.length);
    for (const r of ALL_REPORTS) {
      expect(Boolean(r.link) || (Boolean(r.run) && r.formats.length > 0)).toBe(true);
    }
  });

  it('hides payroll and employee reports from a manager', () => {
    const manager = { roles: ['MANAGER' as const], permissions: ['PAYROLL_READ', 'ATTENDANCE_READ'] };
    expect(canSee(SOURCES.attendance, manager)).toBe(true);
    expect(canSee(SOURCES.payroll, manager)).toBe(false);
    expect(canSee(SOURCES.employees, manager)).toBe(false);
  });

  it('asks for an employee only where the report is about one', () => {
    expect(missingInput(report('time-card'), filters)).toMatch(/employee/i);
    expect(missingInput(report('leave_balance'), filters)).toBeNull();
    expect(missingInput(report('salary-statement'), filters)).toBeNull();
    expect(missingInput(report('attendance-lop'), { ...filters, to: '2026-03-01' })).toMatch(/before/);
  });

  it('downloads the salary statement for the chosen month', async () => {
    const get = vi.spyOn(statutoryReportsService, 'getSalaryStatement')
      .mockResolvedValue({ data: { fileUrl: '/files/a.xlsx' } } as any);
    const save = vi.spyOn(apiService, 'downloadFromPath').mockResolvedValue();

    await report('salary-statement').run!(filters, 'excel');

    expect(get).toHaveBeenCalledWith({ year: 2026, month: 4, format: 'excel' });
    expect(save).toHaveBeenCalledWith('/files/a.xlsx', 'salary-statement-2026-04.xlsx');
  });

  it('filters the employee list by department the way the Employee screen does', async () => {
    const exp = vi.spyOn(employeeService, 'downloadEmployeeExport').mockResolvedValue();

    await report('employee-list').run!({ ...filters, departmentId: 'd1' }, 'excel');

    expect(exp).toHaveBeenCalledWith(
      { filters: JSON.stringify([{ field: 'department', operator: 'equals', value: 'd1' }]) },
      'xlsx',
    );
  });

  it('sends loss-of-pay dates under the names that report uses', async () => {
    const exp = vi.spyOn(attendanceService, 'exportReport')
      .mockResolvedValue({ data: { fileUrl: '/f.pdf' } } as any);
    vi.spyOn(apiService, 'downloadFromPath').mockResolvedValue();

    await report('attendance-lop').run!(filters, 'pdf');

    expect(exp).toHaveBeenCalledWith('lop', 'pdf', { startDate: '2026-04-01', endDate: '2026-04-30' });
  });

  it('names any report served from the sample endpoint as sample data', () => {
    const attendance = report('compliance-att-monthly');
    const sample = REPORTS.find((r) => r.key === 'att-monthly')!.endpoint.includes('/sample/');
    expect(attendance.title.startsWith('SAMPLE')).toBe(sample);
  });

  it('reports a failed leave export', async () => {
    vi.spyOn(leaveService, 'exportReport').mockResolvedValue({ data: { jobRef: 'j1' } } as any);
    vi.spyOn(leaveService, 'getExportStatus')
      .mockResolvedValue({ data: { status: 'failed', errorMessage: 'No data' } } as any);

    await expect(
      runLeaveExport({ reportType: 'LEAVE_BALANCE', format: 'csv' }, async () => {}),
    ).rejects.toThrow('No data');
  });
});
