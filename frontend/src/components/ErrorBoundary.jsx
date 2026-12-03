import { Component } from 'react'

// Last-resort error screen. Without this, a render error leaves a blank page.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    // Leave it in the console so we can see what broke during the demo.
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
