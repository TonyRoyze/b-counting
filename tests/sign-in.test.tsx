import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { SignIn } from '../packages/react-app/src/components/auth/SignIn'
import { WorkspaceAccess } from '../packages/react-app/src/components/auth/WorkspaceAccess'

const mocks = vi.hoisted(() => ({ signIn: vi.fn(), signUp: vi.fn(), claim: vi.fn(), status: 'available' as string, signOut: vi.fn() }))
vi.mock('@convex-dev/auth/methods/username-password/react', () => ({
  useSignInWithUsernamePassword: () => ({ signIn: mocks.signIn, pending: false }),
  useSignUpWithUsernamePassword: () => ({ signUp: mocks.signUp, pending: false }),
}))
vi.mock('@convex-dev/auth/react', () => ({ useAuthActions: () => ({ signOut: mocks.signOut }) }))
vi.mock('convex/react', () => ({ useQuery: () => mocks.status, useMutation: () => mocks.claim }))
vi.mock('../packages/react-app/src/components/AppSidebarLayout', () => ({ AppSidebarLayout: () => <p>Signed-in workspace</p> }))
beforeEach(() => {
  vi.clearAllMocks(); localStorage.removeItem('b-counting-workspace-key'); mocks.status = 'available'
  mocks.signIn.mockResolvedValue({ status: 'complete' }); mocks.signUp.mockResolvedValue({ status: 'complete' }); mocks.claim.mockResolvedValue(null)
})
it('defaults to email/password and normalizes the identifier without altering the password', async () => {
  const user = userEvent.setup(); render(<SignIn />)
  await user.type(screen.getByLabelText('Email'), 'Member@Example.com')
  await user.type(screen.getByLabelText('Password'), 'My-Exact-Password!')
  await user.click(screen.getByRole('button', { name: 'Sign in', exact: true }))
  expect(mocks.signIn).toHaveBeenCalledWith({ username: 'member@example.com', password: 'My-Exact-Password!' })
  expect((screen.getByLabelText('Password') as HTMLInputElement).value).toBe('')
})
it('requires matching passwords before sign-up and displays credential errors', async () => {
  const user = userEvent.setup(); render(<SignIn />)
  await user.click(screen.getByRole('button', { name: 'Create a new account' }))
  await user.type(screen.getByLabelText('Email'), 'member@example.com')
  await user.type(screen.getByLabelText('Password', { exact: true }), 'Strong-password!')
  await user.type(screen.getByLabelText('Confirm password'), 'different-password!')
  await user.click(screen.getByRole('button', { name: 'Create account', exact: true }))
  expect(screen.getByRole('alert').textContent).toContain('do not match')
  expect(mocks.signUp).not.toHaveBeenCalled()
  await user.clear(screen.getByLabelText('Confirm password'))
  await user.type(screen.getByLabelText('Confirm password'), 'Strong-password!')
  mocks.signUp.mockResolvedValue({ status: 'error', userError: { error: 'USERNAME_TAKEN' } })
  await user.click(screen.getByRole('button', { name: 'Create account', exact: true }))
  await waitFor(() => expect(screen.getByRole('alert').textContent).toContain('already exists'))
})
it('requires explicit confirmation to link a legacy workspace and preserves its key', async () => {
  const user = userEvent.setup(), legacyKey = 'c'.repeat(64)
  localStorage.setItem('b-counting-workspace-key', legacyKey)
  const view = render(<WorkspaceAccess />)
  expect(mocks.claim).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Link existing accounts' }))
  expect(mocks.claim).toHaveBeenCalledWith({ legacyKey })
  mocks.status = 'linked'; view.rerender(<WorkspaceAccess />)
  expect(screen.getByText('Signed-in workspace')).toBeTruthy()
  expect(localStorage.getItem('b-counting-workspace-key')).toBe(legacyKey)
})
