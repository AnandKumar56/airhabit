/**
 * @fileoverview Accessible React ErrorBoundary catching rendering exceptions in feature
 * panels and offering client cache reset or local view retry recovery.
 */

import { Component, type ErrorInfo, type ReactNode } from "react";
import { clearAllClientCaches } from "../../lib/planSessionCache.js";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/** Graceful error boundary rendering an accessible `role="alert"` recovery panel. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: "",
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected rendering error.",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("AirHabit ErrorBoundary caught error:", error, info.componentStack);
  }

  private handleResetAndReload = (): void => {
    clearAllClientCaches();
    this.setState({ hasError: false, errorMessage: "" });
    if (typeof window !== "undefined") {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-8 max-w-xl rounded-[12px] border border-[#E2DFD7] bg-[#FFFFFF] p-6 text-[#141615] space-y-4"
        >
          <h2 className="font-display text-xl text-[#141615]">
            {this.props.fallbackTitle ?? "AirHabit recovered from a rendering issue"}
          </h2>
          <p className="text-sm text-[#4F5451]">
            {this.props.fallbackMessage ?? this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="rounded-[12px] bg-[#141615] px-4 py-2 text-xs font-semibold text-[#FFFFFF] cursor-pointer"
            >
              Reset cached state and reload
            </button>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: "" })}
              className="rounded-[12px] border border-[#E2DFD7] bg-[#F7F5F0] px-4 py-2 text-xs font-semibold text-[#141615] cursor-pointer"
            >
              Retry view
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
