import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let display = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        display = parsed.error.includes('Quota exceeded')
          ? 'Firestore daily free-tier quota exceeded. Quota resets tomorrow; check the Spark plan details in Firebase.'
          : `Database access error (${parsed.operationType ?? 'operation'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: display };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SafetyTrack Pro ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-white text-[#1F2421] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#F4F5F4] border border-[#E2E6E3] p-6 sm:p-8 space-y-5">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-6 h-6 text-[#B42318] shrink-0 mt-0.5" aria-hidden="true" />
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-[#1F2421]">
                  Something went wrong
                </h1>
                <p className="text-sm text-[#525D57] leading-relaxed">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#16834A] hover:bg-[#11693B] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Reload SafetyTrack Pro</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
