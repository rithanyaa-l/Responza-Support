import { Component, type ErrorInfo, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  override state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error', error, info.componentStack);
  }

  override render() {
    if (!this.state.error) return this.props.children;
    return (
      <main className="wrap">
        <div className="card empty nodata" style={{ marginTop: 40 }}>
          <h3>Something went wrong</h3>
          <p className="mut">Please reload the page. If this keeps happening, tell your Responza admin.</p>
          <div className="acts" style={{ justifyContent: 'center' }}>
            <button className="p sm" onClick={() => window.location.reload()}>
              Reload
            </button>
          </div>
        </div>
      </main>
    );
  }
}
