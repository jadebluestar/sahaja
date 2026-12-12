import { Component, type ErrorInfo, type ReactNode } from 'react'

type State = { error: Error | null }

/** Last-resort boundary: shows a recoverable message instead of a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }
  static getDerivedStateFromError(error: Error): State {
    return { error }
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    // No personal data is logged; only the error and component stack.
    console.error('Sahaja UI error', error.message, info.componentStack)
  }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-ink-soft">This page hit an unexpected error. Your data is safe. Try reloading the page.</p>
        <div className="mt-6 flex gap-2">
          <button className="rounded-md bg-rose-600 px-4 py-2 font-semibold text-white" onClick={() => window.location.reload()}>Reload</button>
          <a className="rounded-md border border-line-strong px-4 py-2 font-semibold" href="/app">Go to dashboard</a>
        </div>
      </div>
    )
  }
}
