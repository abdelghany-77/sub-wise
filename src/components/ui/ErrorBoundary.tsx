import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { translate } from "../../lib/i18n";

interface Props {
  children: React.ReactNode;
}
interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const lang =
        typeof document !== "undefined" && document.documentElement.lang === "ar" ? "ar" : "en";
      return (
        <div className="flex items-center justify-center min-h-[100dvh] bg-bg p-6 overflow-x-hidden">
          <div className="text-center w-full max-w-md min-w-0 space-y-6 bg-card border border-border rounded-card shadow-modal p-6 sm:p-8">
            <div className="w-16 h-16 rounded-2xl bg-down/12 border border-down/25 flex items-center justify-center mx-auto">
              <AlertTriangle size={32} className="text-down" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-ink mb-2">{translate(lang, "error.title")}</h1>
              <p className="text-sm text-muted leading-relaxed">{translate(lang, "error.desc")}</p>
            </div>
            {this.state.error && (
              <pre className="text-xs text-down bg-down/10 border border-down/25 rounded-xl p-4 text-start overflow-auto max-h-32 whitespace-pre-wrap break-words">
                {this.state.error.message}
              </pre>
            )}
            <button
              onClick={this.handleReset}
              className="inline-flex items-center justify-center gap-2 bg-accent hover:bg-accent/90 text-on-accent font-semibold rounded-xl px-6 min-h-[44px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <RotateCcw size={16} /> {translate(lang, "error.reload")}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
