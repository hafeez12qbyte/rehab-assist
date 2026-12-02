import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import Nav, { Footer } from './components/Nav'
import Home from './pages/Home'
import { Register, Login } from './pages/Auth'
import Library from './pages/Library'
import LiveSession from './pages/LiveSession'
import Dashboard from './pages/Dashboard'
import History from './pages/History'
import { currentUser } from './lib/store'

function Protected({ children }) {
  return currentUser() ? children : <Navigate to="/login" replace />
}
function GuestOnly({ children }) {
  return currentUser() ? <Navigate to="/dashboard" replace /> : children
}
function NotFound() {
  return (
    <section className="section"><div className="container">
      <h1 style={{ fontSize: '2rem' }}>Page not found</h1>
      <p style={{ color: 'var(--slate)' }}>The page you are looking for does not exist. <a href="/">Return to the home page</a>.</p>
    </div></section>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Nav />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/exercises" element={<Library />} />
          <Route path="/session" element={<Protected><LiveSession /></Protected>} />
          <Route path="/dashboard" element={<Protected><Dashboard /></Protected>} />
          <Route path="/history" element={<Protected><History /></Protected>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  )
}
