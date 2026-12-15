import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let readable = error.message;
    try {
      const parsed = JSON.parse(error.message) as { error?: string; operationType?: string; path?: string };
      if (parsed.error) {
        readable = `${parsed.error} (${parsed.operationType ?? 'op'} ${parsed.path ?? ''})`;
      }
    } catch {
      // plain error string
    }
    return { hasError: true, message: readable };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F4EF] dark:bg-[#141413] p-6">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E0D6] dark:border-[#2E2C28] bg-[#FDFCF9] dark:bg-[#1E1D1B] p-6">
            <h2 className="font-display text-xl font-semibold text-[#1E1D1A] dark:text-[#F2EFE9]">
              Terjadi Gangguan / Something Went Wrong
            </h2>
            <p className="mt-2 text-sm text-[#666258] dark:text-[#A09B90] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-[#1F4E46] dark:bg-[#52A696] px-4 py-2.5 text-sm font-medium text-[#F6F4EF] dark:text-[#121917] hover:opacity-90 transition-opacity"
            >
              Muat Ulang / Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
