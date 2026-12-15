export const TOUR_VERSION = '1.0.0';

export const TOUR_IDS = {
  QUICK: 'quick_tour',
  INTERACTIVE: 'interactive_demo',
};

export const CONTEXTUAL_TOUR_PREFIX = 'contextual_';

export const INTERACTIVE_SECTIONS = [
  'Getting Started',
  'Resource Configuration',
  'Intelligent Scheduling',
  'Operational Analysis',
  'Conflict Resolution',
];

export const TOUR_EVENTS = {
  EMPLOYEE_SELECTED: 'employee:selected',
  POD_SELECTED: 'pod:selected',
  BRAND_SELECTED: 'brand:selected',
  CALENDAR_SELECTED: 'calendar:selected',
  ROSTER_GENERATED: 'roster:generated',
  ROSTER_REGENERATED: 'roster:regenerated',
  ROSTER_VIEW_CHANGED: 'roster:viewChanged',
  SCHEDULE_CELL_OPENED: 'roster:cellOpened',
  ABSENCE_CREATED: 'absence:created',
  CONFLICT_SELECTED: 'conflict:selected',
  EDIT_PREVIEW_COMPLETED: 'roster:editPreviewed',
  ROSTER_REVISION_SAVED: 'roster:revisionSaved',
};
