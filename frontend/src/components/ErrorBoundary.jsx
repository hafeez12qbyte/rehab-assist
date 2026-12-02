import { Component } from 'react'

// App-level error boundary (react-expert guidance: never ship without one).
// A rendering crash shows a recoverable message instead of a blank page.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    // Kept in the console for the demo; a production build would report this.
    console.error('RehabAssist render error:', error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="container section">
          <div className="card empty-state" role="alert">
            <h3>Something went wrong on this page</h3>
            <p>Your account and saved sessions are stored on the server, so nothing is lost. Reloading usually fixes it.</p>
            <button type="button" className="btn" onClick={() => window.location.reload()}>
              Reload the page
            </button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
