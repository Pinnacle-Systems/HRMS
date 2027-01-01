import { screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ComplianceShell from '../../src/pages/compliance/ComplianceShell';
import { ToastProvider } from '../../src/pages/compliance/Toast';
import { complianceService } from '../../src/services/modules/compliance';
import { renderWithProviders } from '../helpers/render';

const auth = vi.hoisted(() => ({ roles: ['HR'], permissions: ['PAYROLL_READ', 'PAYROLL_WRITE'] }));

vi.mock('../../src/auth/authContext', () => ({
  useAuth: () => ({
    hasAnyRole: (roles: string[]) => roles.some((r) => auth.roles.includes(r)),
    hasAllPermissions: (p: string[]) => p.every((x) => auth.permissions.includes(x)),
  }),
}));

vi.mock('../../src/services/modules/department', () => ({
  departmentService: { getActiveDepartments: vi.fn().mockResolvedValue({ data: [] }) },
}));

const open = (route: string) =>
  renderWithProviders(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ToastProvider>
        <ComplianceShell />
      </ToastProvider>
    </QueryClientProvider>,
    { route },
  );

const draftRule = {
  id: 'r1', stateCode: 'TN', establishmentType: 'FACTORY', ruleKey: 'OT_MONTHLY_LIMIT',
  value: 50, unit: 'hours', status: 'DRAFT',
} as const;

describe('ComplianceShell', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    auth.roles = ['HR'];
    auth.permissions = ['PAYROLL_READ', 'PAYROLL_WRITE'];
    vi.spyOn(complianceService, 'getRules').mockResolvedValue([draftRule]);
  });

  it('marks a draft rule as not approved and offers approval', async () => {
    open('/compliance/setup');

    expect(await screen.findByText('OT monthly limit')).toBeInTheDocument();
    expect(screen.getByText('Draft - not approved')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /approve ot_monthly_limit/i })).toBeInTheDocument();
  });

  it('is view only for a manager', async () => {
    auth.roles = ['MANAGER'];
    auth.permissions = ['PAYROLL_READ'];
    open('/compliance/setup');

    expect(await screen.findByText('OT monthly limit')).toBeInTheDocument();
    expect(screen.getByText('View only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /approve|edit/i })).not.toBeInTheDocument();
  });

  it('shows the backend reason when loading fails', async () => {
    vi.spyOn(complianceService, 'getRules').mockRejectedValue({ status: 500, message: 'Rule pack not seeded' });
    open('/compliance/setup');

    expect(await screen.findByText('Rule pack not seeded')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('never reports a check as passed when it could not load', async () => {
    const fail = { status: 500, message: 'down' };
    for (const method of ['getRules', 'getStateRates', 'getForms', 'getOtHeadroom', 'getOtPolicyCheck', 'getWagePaymentStatus', 'getDashboard'] as const) {
      vi.spyOn(complianceService, method).mockRejectedValue(fail);
    }
    open('/compliance');

    expect(await screen.findAllByText('Could not check')).toHaveLength(6);
    expect(screen.queryByText(/approved|no findings|paid on time/i, { selector: 'span' })).not.toBeInTheDocument();
  });

  it('keeps sample data separate from the real attendance report', async () => {
    vi.spyOn(complianceService, 'getForms').mockResolvedValue([]);
    open('/compliance/reports');

    expect(await screen.findByText('Sample data for demonstration only')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Monthly attendance as Excel' })).toBeInTheDocument();
  });
});
