import { lazy } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { AppLayout } from '../layouts/AppLayout.jsx';

const OverviewPage = lazy(() =>
  import('../pages/OverviewPage.jsx').then((m) => ({ default: m.OverviewPage }))
);
const RosterPlannerPage = lazy(() =>
  import('../pages/RosterPlannerPage.jsx').then((m) => ({ default: m.RosterPlannerPage }))
);
const EmployeesPage = lazy(() =>
  import('../pages/EmployeesPage.jsx').then((m) => ({ default: m.EmployeesPage }))
);
const BrandsProcessesPage = lazy(() =>
  import('../pages/BrandsProcessesPage.jsx').then((m) => ({ default: m.BrandsProcessesPage }))
);
const PodsPage = lazy(() =>
  import('../pages/PodsPage.jsx').then((m) => ({ default: m.PodsPage }))
);
const AllocationsPage = lazy(() =>
  import('../pages/AllocationsPage.jsx').then((m) => ({ default: m.AllocationsPage }))
);
const AvailabilityPage = lazy(() =>
  import('../pages/AvailabilityPage.jsx').then((m) => ({ default: m.AvailabilityPage }))
);
const WorkingRulesPage = lazy(() =>
  import('../pages/WorkingRulesPage.jsx').then((m) => ({ default: m.WorkingRulesPage }))
);
const SettingsPage = lazy(() =>
  import('../pages/SettingsPage.jsx').then((m) => ({ default: m.SettingsPage }))
);
const ConflictCenterPage = lazy(() =>
  import('../pages/ConflictCenterPage.jsx').then((m) => ({ default: m.ConflictCenterPage }))
);

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/app" replace />} />
      <Route path="/app" element={<AppLayout />}>
        <Route index element={<OverviewPage />} />
        <Route path="employees" element={<EmployeesPage />} />
        <Route path="brands" element={<BrandsProcessesPage />} />
        <Route path="pods" element={<PodsPage />} />
        <Route path="allocations" element={<AllocationsPage />} />
        <Route path="availability" element={<AvailabilityPage />} />
        <Route path="rules" element={<WorkingRulesPage />} />
        <Route path="coverage" element={<Navigate to="/app/rosters?view=brand" replace />} />
        <Route path="rosters" element={<RosterPlannerPage />} />
        <Route path="conflicts" element={<ConflictCenterPage />} />
        <Route path="settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/app" replace />} />
    </Routes>
  );
}
