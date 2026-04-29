import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
    try {
      window.electronAPI.send('app:log-error', `${error.message}\n${error.stack}\n${JSON.stringify(errorInfo)}`);
    } catch (e) {}
  }

  public render() {
    if (this.state.hasError) {
      return (
        this.props.fallback || (
          <div className="flex flex-col items-center justify-center min-h-screen bg-[#0D0F14] text-white p-8 animate-in fade-in duration-500">
            <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mb-6">
              <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold mb-2">Shield Component Failure</h1>
            <p className="text-gray-400 mb-8 max-w-md text-center">
              An unexpected error occurred in the UI layer. Your core privacy protections remain active in the background.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-6 py-2 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all font-medium"
            >
              Restart Interface
            </button>
            {this.state.error && (
              <pre className="mt-8 p-4 bg-black/40 rounded-lg text-xs text-red-400/60 max-w-2xl overflow-auto border border-red-500/10">
                {this.state.error.stack}
              </pre>
            )}
          </div>
        )
      );
    }

    return this.props.children;
  }
}
