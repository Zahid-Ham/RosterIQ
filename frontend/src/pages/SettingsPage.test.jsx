import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { ThemeProvider } from '../contexts/ThemeContext.jsx';
import { SettingsPage } from './SettingsPage.jsx';

describe('SettingsPage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders workspace profile, scheduling policies, demo scenarios, and dataset summary', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url) => {
        const u = String(url);
        let body = {};
        if (u.includes('/health')) {
          body = { status: 'ok', version: '0.1.0', environment: 'development', repository: 'in_memory' };
        } else if (u.includes('/workspace')) {
          body = { id: 'dev_ws_default', name: 'Demo Workspace', timezone: 'Asia/Kolkata', workspaceType: 'development' };
        } else if (u.includes('/demo/scenarios')) {
          body = [
            { key: 'feasible_baseline', name: 'Feasible Baseline', description: 'Baseline desc' },
            { key: 'infeasible_shortage', name: 'Infeasible Shortage Scenario', description: 'Infeasible desc' },
          ];
        } else if (u.includes('/audit-events')) {
          body = { items: [] };
        } else {
          body = {
            workspaceId: 'dev_ws_default',
            scenario: 'feasible_baseline',
            employeeCount: 32,
            activeEmployeeCount: 32,
            brandCount: 25,
            activeBrandCount: 25,
            podCount: 3,
            processCount: 4,
            brandProcessCount: 36,
            primaryAllocationCount: 40,
            backupAllocationCount: 17,
            singleResourceBrandCount: 20,
            singleResourceBrandRatio: 0.8,
            calendarCount: 4,
            holidayCount: 3,
            absenceCount: 4,
          };
        }
        return { ok: true, headers: { get: () => 'application/json' }, json: async () => body };
      })
    );

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/app/settings']}>
          <Routes>
            <Route path="/app/settings" element={<SettingsPage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Workspace Settings' })).toBeInTheDocument();
      expect(screen.getByText('Calendar month')).toBeInTheDocument();
      expect(screen.getByText('dev_ws_default')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Data & Integrations/i }));
    await waitFor(() => {
      expect(screen.getByText('Feasible Baseline')).toBeInTheDocument();
      expect(screen.getByText('Infeasible Shortage Scenario')).toBeInTheDocument();
      expect(screen.getByText('32 / 32')).toBeInTheDocument();
      expect(screen.getByText('20 (80%)')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('tab', { name: /Scheduling/i }));
    await waitFor(() => {
      expect(screen.getByText('Google OR-Tools CP-SAT')).toBeInTheDocument();
    });
  });
});
