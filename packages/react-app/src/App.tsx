import { ConvexReactClient, useConvexAuth } from 'convex/react'
import { ConvexAuthProvider } from '@convex-dev/auth/react'
import { api } from '../../../convex/_generated/api'
import { SignIn, DesktopApproval } from './components/auth/SignIn'
import { WorkspaceAccess } from './components/auth/WorkspaceAccess'
import { lazy, Suspense } from "react"
const ExamplePage = lazy(() => import("./app/example/ExamplePage"))

const convexUrl = import.meta.env.VITE_CONVEX_URL
const convex = convexUrl ? new ConvexReactClient(convexUrl) : null
const approvalToken = new URLSearchParams(window.location.hash.slice(1)).get('desktop-sign-in')

function AuthenticatedApp() {
  const { isLoading, isAuthenticated } = useConvexAuth()
  if (approvalToken && /^[a-f0-9]{64}$/.test(approvalToken)) return <DesktopApproval approvalToken={approvalToken} />
  if (isLoading) return <p role="status" className="p-8">Connecting to B Counting…</p>
  return isAuthenticated ? <WorkspaceAccess /> : <SignIn />
}

export default function App() {
  if (window.location.pathname.replace(/\/$/, "") === "/example") return <Suspense fallback={<p role="status">Loading example…</p>}><ExamplePage /></Suspense>
  return convex ? (
    <ConvexAuthProvider client={convex} api={api.auth} ambientSignIns={[]}><AuthenticatedApp /></ConvexAuthProvider>
  ) : <div className="p-8">Set VITE_CONVEX_URL to connect your accounting workspace.</div>
}
