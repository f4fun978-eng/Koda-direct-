import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected storefront error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Storefront ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'An unexpected error occurred. Please reload the storefront and try again.';
      try {
        const parsed = JSON.parse(this.state.message) as { error?: string };
        if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
          friendly = 'You do not have permission to perform this action. Please sign in and try again.';
        }
      } catch {
        // Keep friendly generic message
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F1E9] p-6 dark:bg-[#100F0D]">
          <div className="max-w-md rounded-2xl border border-[#DDD6CA] bg-[#FFFEFA] p-8 text-center dark:border-[#2F2B26] dark:bg-[#191714]">
            <h1 className="text-xl font-bold text-[#181411] dark:text-[#F4EFE6]">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#615850] dark:text-[#ABA196]">{friendly}</p>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && window.location.hash) {
                  window.history.replaceState(
                    null,
                    '',
                    window.location.pathname + window.location.search
                  );
                }
                this.setState({ hasError: false, message: '' });
              }}
              className="mt-6 inline-flex items-center justify-center rounded-xl bg-[#181411] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#C2412D] dark:bg-[#F4EFE6] dark:text-[#181411]"
            >
              Reload Storefront
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
