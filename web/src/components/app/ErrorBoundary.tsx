'use client';

import { Component, type ReactNode } from "react";
import { reportClientError } from "@/lib/report-client-error";

type Props = {
  /** Label sent with the report, e.g. "envios:card". */
  where: string;
  /** What to show instead of the broken part. `reset` tries to render it again. */
  fallback: (error: Error, reset: () => void) => ReactNode;
  /** When this changes, a broken boundary tries again (e.g. new data). */
  resetKey?: unknown;
  children: ReactNode;
};
type State = { error: Error | null; key: unknown };

/** Keeps a render error inside one part of the page (a card, the queue, the drawer) and reports it. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  static getDerivedStateFromProps(props: Props, state: State): Partial<State> | null {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    reportClientError(error, "boundary", { where: this.props.where, componentStack: info.componentStack });
  }

  reset = () => this.setState({ error: null });

  render() {
    return this.state.error ? this.props.fallback(this.state.error, this.reset) : this.props.children;
  }
}
