import { Component, type ErrorInfo, type ReactNode } from "react";

interface State {
  failed: boolean;
}

/** Keeps one broken setting from blanking the whole window. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("[settings] view crashed", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="st-crash" role="alert">
        <p>Cette section n'a pas pu s'afficher.</p>
        <button type="button" className="st-link" onClick={() => this.setState({ failed: false })}>
          Réessayer
        </button>
      </div>
    );
  }
}
