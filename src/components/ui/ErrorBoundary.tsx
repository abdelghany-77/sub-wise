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
          <div className="text-center w-full max-w-md min-w-0 space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-rose-500/20 flex items-center justify-center mx-auto">
              <AlertTriangle size={32} className="text-rose-400" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-ink mb-2">{translate(lang, "error.title")}</h1>
              <p className="text-sm text-muted leading-relaxed">{translate(lang, "error.desc")}</p>
            </div>
            {this.state.error && (
              <pre className="text-xs text-rose-400/70 bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-left overflow-auto max-h-32 whitespace-pre-wrap break-words">
                {this.state.error.message}
              </pre>
            )}
            <button
              onClick={this.handleReset}
              className="inline-flex items-center gap-2 bg-blue-500 hover:bg-blue-400 text-white font-medium rounded-xl px-6 py-3 transition-all shadow-lg shadow-blue-900/30"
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
