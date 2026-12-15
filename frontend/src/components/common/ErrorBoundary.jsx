import { Component } from 'react';
import { AlertTriangle } from 'lucide-react';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex min-h-screen items-center justify-center bg-surface-canvas p-6"
        >
          <div className="w-full max-w-md rounded-md border border-border bg-surface p-6">
            <div className="mb-3 flex items-center gap-2 text-status-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              <h1 className="text-base font-semibold">Application error</h1>
            </div>
            <p className="mb-4 text-sm text-content-secondary">
              {this.state.error?.message ||
                'An unexpected error occurred while rendering this view.'}
            </p>
            <button
              type="button"
              onClick={this.handleReset}
              className="rounded border border-border-strong bg-surface px-3 py-1.5 text-sm font-medium text-content hover:bg-surface-muted"
            >
              Try again
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
