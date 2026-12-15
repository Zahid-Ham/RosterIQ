import { PageContainer } from '../components/layout/PageContainer.jsx';
import { EmptyState } from '../components/common/EmptyState.jsx';

export function PlaceholderPage({ title, description, phaseLabel }) {
  return (
    <PageContainer title={title} description={description}>
      <EmptyState
        title={`${title} module scaffolded`}
        description={`This route is reserved for ${phaseLabel}. No mock data or placeholder analytics are displayed in Phase 00.`}
      />
    </PageContainer>
  );
}
