import { CONTEXTUAL_TOUR_PREFIX, TOUR_EVENTS, TOUR_IDS } from './constants.js';

export const QUICK_TOUR_STEPS = [
  {
    id: 'quick_welcome',
    route: '/app',
    target: 'app-brand',
    fallbackTarget: 'guided-demo-btn',
    title: 'Welcome to RosterIQ',
    description:
      'RosterIQ solves multi-brand D2C workforce scheduling by aligning employee capacity, approved leave, and brand operating rules into conflict-free monthly rosters.',
    placement: 'right',
    stepType: 'informational',
  },
  {
    id: 'quick_overview',
    route: '/app',
    target: 'overview-metrics',
    title: 'Operations Overview',
    description:
      'Monitor active workforce size, brand count, monthly staffing coverage, and blocking conflicts at a glance before diving into detailed schedules.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'quick_resources',
    route: '/app',
    target: 'sidebar-resources',
    fallbackTarget: 'app-main',
    title: 'Resource Management',
    description:
      'Manage employees, brands, processes, and organizational pods. Together they define who can cover which client workflows.',
    placement: 'right',
    stepType: 'informational',
  },
  {
    id: 'quick_allocations_availability',
    route: '/app/allocations',
    target: 'allocation-table',
    title: 'Allocations & Availability',
    description:
      'Primary and backup allocations establish resource eligibility, while daily capacity (480 min default) and approved absences govern real availability.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'quick_working_rules',
    route: '/app/rules',
    target: 'operating-rules',
    title: 'Working Rules & Calendars',
    description:
      'Each brand and process can follow an independent operating calendar, holiday policy, and weekday staffing requirement.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'quick_generate_roster',
    route: '/app',
    target: 'generate-roster',
    title: 'Intelligent Roster Generation',
    description:
      'Click Generate roster to run the Google OR-Tools CP-SAT constraint solver, respecting weekly rest, capacity, leave, and staffing demand.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'quick_five_views',
    route: '/app/rosters',
    target: 'roster-view-switcher',
    title: 'Five Operational Views',
    description:
      'Inspect the exact same persisted roster revision from Company, Pod, Brand, Process, or Employee perspectives without duplicating data.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'quick_conflict_resolution',
    route: '/app/conflicts',
    target: 'conflict-queue',
    title: 'Conflict Resolution Center',
    description:
      'Review staffing shortages and preference warnings, inspect eligible replacement candidates, preview impact, and apply validated manual revisions.',
    placement: 'right',
    stepType: 'informational',
  },
];

export const INTERACTIVE_DEMO_STEPS = [
  {
    id: 'demo_intro',
    section: 'Getting Started',
    route: '/app',
    target: 'app-main',
    title: 'Operations Manager Scenario',
    description:
      'You are managing workforce scheduling across multiple D2C brands. RosterIQ connects employee availability, brand demand, and scheduling constraints into one auditable workflow.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_overview',
    section: 'Getting Started',
    route: '/app',
    target: 'overview-metrics',
    title: 'Operations Overview Metrics',
    description:
      'These live cards summarize active employees, active brands, monthly coverage, and blocking conflicts alongside pod-level operational health.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_dataset',
    section: 'Getting Started',
    route: '/app/settings?tab=integrations',
    target: 'demo-dataset-summary',
    title: 'Inspect Demo Dataset',
    description:
      'Review the current workspace dataset counts and active scenario. Existing user workspaces are never silently reset.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_employees',
    section: 'Resource Configuration',
    route: '/app/employees',
    target: 'employee-directory',
    title: 'Employee Management',
    description:
      'Select any employee in the directory to inspect their identity, daily working capacity, process skills, weekly-off preferences, and effective allocations.',
    placement: 'right',
    stepType: 'action',
    requiredEvent: TOUR_EVENTS.EMPLOYEE_SELECTED,
    actionHint: 'Click any employee row in the directory to continue (or click Skip step).',
    allowSkipStep: true,
  },
  {
    id: 'demo_pods',
    section: 'Resource Configuration',
    route: '/app/pods',
    target: 'pod-directory',
    title: 'Organizational Pods',
    description:
      'Select a pod to inspect its Pod Lead, team members, owned brands, and cross-pod resource support.',
    placement: 'right',
    stepType: 'action',
    requiredEvent: TOUR_EVENTS.POD_SELECTED,
    actionHint: 'Select a pod from the directory to inspect its composition.',
    allowSkipStep: true,
  },
  {
    id: 'demo_brands',
    section: 'Resource Configuration',
    route: '/app/brands',
    target: 'brand-directory',
    title: 'Client Brands',
    description:
      'Each brand represents a client business with its own owning pod, operating calendar, and service-level requirements.',
    placement: 'right',
    stepType: 'informational',
  },
  {
    id: 'demo_brand_processes',
    section: 'Resource Configuration',
    route: '/app/brands',
    target: 'brand-process-config',
    title: 'Brand-Process Requirements',
    description:
      'Brands configure specific processes (Customer Support, Abandoned Cart, Non-Delivery Report, Retention) with minimum staffing, effort minutes, and scheduling mode.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_calendars',
    section: 'Resource Configuration',
    route: '/app/rules',
    target: 'operating-rules',
    title: 'Operating Calendars & Precedence',
    description:
      'Operating calendars define weekly operating days, holiday policies, and date-specific overrides. Brand demand remains independent of individual employee holidays.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_allocations',
    section: 'Resource Configuration',
    route: '/app/allocations',
    target: 'allocation-table',
    title: 'Resource Allocations',
    description:
      'Primary and backup allocations define who is eligible to cover a brand-process, including cross-pod support within shared daily capacity.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_availability',
    section: 'Resource Configuration',
    route: '/app/availability',
    target: 'availability-calendar',
    title: 'Leave & Availability',
    description:
      'Approved leaves, comp-offs, mandatory unavailability, weekly offs, and public holidays constrain when employees can work—without removing brand demand.',
    placement: 'top',
    stepType: 'informational',
  },
  {
    id: 'demo_generate_roster',
    section: 'Intelligent Scheduling',
    route: '/app/rosters',
    target: 'generate-roster',
    title: 'Generate Monthly Roster',
    description:
      'Open Generate roster and run the OR-Tools CP-SAT solver for December 2026. The step advances automatically once the backend saves and validates the roster.',
    placement: 'bottom',
    stepType: 'action',
    requiredEvent: TOUR_EVENTS.ROSTER_GENERATED,
    actionHint: 'Click "Generate roster" and submit to execute the real solver.',
    allowSkipStep: true,
  },
  {
    id: 'demo_company_view',
    section: 'Operational Analysis',
    route: '/app/rosters?view=company',
    target: 'company-roster-grid',
    title: 'Company Roster View',
    description:
      'Inspect daily statuses across all employees: W (Working), O (Weekly off), L (Leave), C (Comp-off), H (Holiday), and U (Unavailable). Click any cell to inspect assignments.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_pod_view',
    section: 'Operational Analysis',
    route: '/app/rosters?view=pod',
    target: 'roster-view-switcher',
    title: 'Pod Roster View',
    description:
      'Pod View aggregates team-level staffing coverage, owned-brand demand, and inbound/outbound cross-pod support.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_brand_view',
    section: 'Operational Analysis',
    route: '/app/rosters?view=brand',
    target: 'roster-view-switcher',
    title: 'Brand Roster View',
    description:
      'Brand View compares daily required versus assigned staffing per process and surfaces any brand-level shortfalls.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_process_view',
    section: 'Operational Analysis',
    route: '/app/rosters?view=process',
    target: 'roster-view-switcher',
    title: 'Process Roster View',
    description:
      'Process View monitors a single workflow (such as Customer Support) across all active brands simultaneously.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_employee_view',
    section: 'Operational Analysis',
    route: '/app/rosters?view=employee',
    target: 'roster-view-switcher',
    title: 'Employee Roster View',
    description:
      'Employee View displays an individual monthly calendar, daily assignments, capacity utilization, and weekly-off adherence.',
    placement: 'bottom',
    stepType: 'informational',
  },
  {
    id: 'demo_simulate_absence',
    section: 'Conflict Resolution',
    route: '/app/availability',
    target: 'availability-add-absence',
    title: 'Simulate Unexpected Absence',
    description:
      'In this isolated demo workspace, record an approved leave for an employee and observe how regenerating the roster respects the leave without touching your original workspace.',
    placement: 'bottom',
    stepType: 'action',
    requiresIsolatedDemo: true,
    requiredEvent: TOUR_EVENTS.ABSENCE_CREATED,
    actionHint: 'Use "+ Add absence" to record an approved leave (or Skip step).',
    allowSkipStep: true,
  },
  {
    id: 'demo_shortage_scenario',
    section: 'Conflict Resolution',
    route: '/app/rosters',
    target: 'generate-roster',
    title: 'Staffing Shortage Scenario',
    description:
      'When eligible resources are insufficient, the strict solver reports infeasibility and diagnostic mode produces a partial, non-publishable roster highlighting exact shortfalls.',
    placement: 'bottom',
    stepType: 'informational',
    requiresIsolatedDemo: true,
  },
  {
    id: 'demo_conflict_resolution',
    section: 'Conflict Resolution',
    route: '/app/conflicts',
    target: 'conflict-queue',
    title: 'Conflict Resolution & Impact Preview',
    description:
      'Select a conflict to inspect affected date, brand, process, eligible vs ineligible replacements, and preview coverage impact before applying a new revision.',
    placement: 'right',
    stepType: 'informational',
    requiresIsolatedDemo: true,
  },
  {
    id: 'demo_validation_completion',
    section: 'Conflict Resolution',
    route: '/app/rosters',
    target: 'roster-validation-actions',
    title: 'Validation & Publication Control',
    description:
      'Every roster passes through independent validation and revision tracking. Invalid or stale rosters are blocked from publication so managers retain full control.',
    placement: 'bottom',
    stepType: 'informational',
  },
];

export const CONTEXTUAL_TOURS = {
  overview: {
    id: `${CONTEXTUAL_TOUR_PREFIX}overview`,
    title: 'Overview Guide',
    steps: [
      {
        id: 'ctx_ov_metrics',
        route: '/app',
        target: 'overview-metrics',
        title: 'Key Operational Metrics',
        description: 'Track active employees, active brands, monthly coverage, and blocking conflicts.',
        placement: 'bottom',
      },
      {
        id: 'ctx_ov_generate',
        route: '/app',
        target: 'generate-roster',
        title: 'Generate Roster',
        description: 'Run the CP-SAT optimization engine for the selected month.',
        placement: 'bottom',
      },
      {
        id: 'ctx_ov_nav',
        route: '/app',
        target: 'sidebar-resources',
        fallbackTarget: 'app-main',
        title: 'Resource Inputs',
        description: 'Configure employees, brands, pods, allocations, and availability before generating.',
        placement: 'right',
      },
    ],
  },
  rosters: {
    id: `${CONTEXTUAL_TOUR_PREFIX}rosters`,
    title: 'Roster Planner Guide',
    steps: [
      {
        id: 'ctx_ros_views',
        route: '/app/rosters',
        target: 'roster-view-switcher',
        title: 'Five Stakeholder Views',
        description: 'Switch between Company, Pod, Brand, Process, and Employee views on the same revision.',
        placement: 'bottom',
      },
      {
        id: 'ctx_ros_gen',
        route: '/app/rosters',
        target: 'generate-roster',
        title: 'Generate New Roster',
        description: 'Create a fresh draft roster for the selected month using current workspace rules.',
        placement: 'bottom',
      },
      {
        id: 'ctx_ros_val',
        route: '/app/rosters',
        target: 'roster-validation-actions',
        title: 'Validate & Publish',
        description: 'Run independent validation and publish only when zero blocking conflicts remain.',
        placement: 'bottom',
      },
    ],
  },
  employees: {
    id: `${CONTEXTUAL_TOUR_PREFIX}employees`,
    title: 'Employee Management Guide',
    steps: [
      {
        id: 'ctx_emp_dir',
        route: '/app/employees',
        target: 'employee-directory',
        title: 'Employee Directory',
        description: 'Search and filter employees by pod, status, or designation.',
        placement: 'right',
      },
      {
        id: 'ctx_emp_cap',
        route: '/app/employees',
        target: 'employee-capacity',
        title: 'Capacity & Profile Tabs',
        description: 'Inspect daily capacity, allocations, availability, weekly-off preferences, and audit history.',
        placement: 'top',
      },
    ],
  },
  brands: {
    id: `${CONTEXTUAL_TOUR_PREFIX}brands`,
    title: 'Brands & Processes Guide',
    steps: [
      {
        id: 'ctx_brd_dir',
        route: '/app/brands',
        target: 'brand-directory',
        title: 'Brand Directory',
        description: 'Select any client brand to inspect its pod ownership and operating calendar.',
        placement: 'right',
      },
      {
        id: 'ctx_brd_cfg',
        route: '/app/brands',
        target: 'brand-process-config',
        title: 'Process Staffing Rules',
        description: 'Configure minimum staffing, effort minutes, and fixed or flexible mode per process.',
        placement: 'top',
      },
    ],
  },
  pods: {
    id: `${CONTEXTUAL_TOUR_PREFIX}pods`,
    title: 'Pods Management Guide',
    steps: [
      {
        id: 'ctx_pod_dir',
        route: '/app/pods',
        target: 'pod-directory',
        title: 'Pod Directory',
        description: 'Review pod leads, member counts, owned brands, and active status.',
        placement: 'right',
      },
      {
        id: 'ctx_pod_ws',
        route: '/app/pods',
        target: 'pod-workspace',
        title: 'Pod Allocations & Cross-Pod Support',
        description: 'Inspect internal allocations as well as inbound and outbound cross-pod support.',
        placement: 'top',
      },
    ],
  },
  allocations: {
    id: `${CONTEXTUAL_TOUR_PREFIX}allocations`,
    title: 'Resource Allocations Guide',
    steps: [
      {
        id: 'ctx_alc_tbl',
        route: '/app/allocations',
        target: 'allocation-table',
        title: 'Allocation Matrix',
        description: 'Filter primary and backup eligibility across employees, brands, processes, and pods.',
        placement: 'top',
      },
    ],
  },
  availability: {
    id: `${CONTEXTUAL_TOUR_PREFIX}availability`,
    title: 'Leave & Availability Guide',
    steps: [
      {
        id: 'ctx_avl_cal',
        route: '/app/availability',
        target: 'availability-calendar',
        title: 'Monthly Availability Calendar',
        description: 'Review approved leave, comp-offs, unavailability, weekly offs, and public holidays.',
        placement: 'top',
      },
      {
        id: 'ctx_avl_add',
        route: '/app/availability',
        target: 'availability-add-absence',
        title: 'Record Absence',
        description: 'Add leave, comp-off, or unavailability records that future roster runs will respect.',
        placement: 'bottom',
      },
    ],
  },
  rules: {
    id: `${CONTEXTUAL_TOUR_PREFIX}rules`,
    title: 'Working Rules & Calendars Guide',
    steps: [
      {
        id: 'ctx_rul_ops',
        route: '/app/rules',
        target: 'operating-rules',
        title: 'Operating Calendars',
        description: 'Inspect weekday rules, holiday policies, date overrides, and brand-process usage.',
        placement: 'top',
      },
    ],
  },
  conflicts: {
    id: `${CONTEXTUAL_TOUR_PREFIX}conflicts`,
    title: 'Conflict Center Guide',
    steps: [
      {
        id: 'ctx_cnf_q',
        route: '/app/conflicts',
        target: 'conflict-queue',
        title: 'Conflict Queue',
        description: 'Filter blocking conflicts and preference warnings by severity, brand, process, or pod.',
        placement: 'right',
      },
      {
        id: 'ctx_cnf_res',
        route: '/app/conflicts',
        target: 'resolution-preview',
        title: 'Resolution Preview & Apply',
        description: 'Inspect eligible replacements and always preview coverage impact before saving a revision.',
        placement: 'left',
      },
    ],
  },
  settings: {
    id: `${CONTEXTUAL_TOUR_PREFIX}settings`,
    title: 'Workspace Settings Guide',
    steps: [
      {
        id: 'ctx_set_sum',
        route: '/app/settings?tab=integrations',
        target: 'demo-dataset-summary',
        title: 'Demo Scenario & Dataset',
        description: 'Inspect live workspace counts, repository mode, and reset or switch demo scenarios.',
        placement: 'top',
      },
    ],
  },
};

export function getTourDefinition(tourId) {
  if (tourId === TOUR_IDS.QUICK) {
    return { id: TOUR_IDS.QUICK, title: 'Quick Product Tour', steps: QUICK_TOUR_STEPS };
  }
  if (tourId === TOUR_IDS.INTERACTIVE) {
    return {
      id: TOUR_IDS.INTERACTIVE,
      title: 'Interactive Guided Demo',
      steps: INTERACTIVE_DEMO_STEPS,
    };
  }
  if (tourId && tourId.startsWith(CONTEXTUAL_TOUR_PREFIX)) {
    const key = tourId.slice(CONTEXTUAL_TOUR_PREFIX.length);
    return CONTEXTUAL_TOURS[key] || null;
  }
  return null;
}

export function getContextualKeyForPath(pathname) {
  const map = {
    '/app': 'overview',
    '/app/rosters': 'rosters',
    '/app/employees': 'employees',
    '/app/brands': 'brands',
    '/app/pods': 'pods',
    '/app/allocations': 'allocations',
    '/app/availability': 'availability',
    '/app/rules': 'rules',
    '/app/conflicts': 'conflicts',
    '/app/settings': 'settings',
  };
  return map[pathname] || null;
}
