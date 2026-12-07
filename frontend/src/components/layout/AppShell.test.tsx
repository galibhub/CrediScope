import { describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AppShell } from './AppShell'

vi.mock('../../hooks/PlatformDataProvider', () => ({
  PlatformDataProvider: ({ children }: { children: ReactNode }) => children,
}))

vi.mock('../../hooks/usePlatformData', () => ({
  usePlatformData: () => ({
    loading: false,
    apiReachable: true,
    health: null,
    modelInfo: null,
    healthError: null,
    modelInfoError: null,
    refresh: vi.fn(),
  }),
}))

function makeRouter(initialPath = '/workspace/assessments/new') {
  return createMemoryRouter([
    { path: '/', element: <h1>Public website home</h1> },
    {
      path: '/workspace',
      element: <AppShell />,
      children: [
        { index: true, element: <h1>Workspace overview page</h1> },
        { path: 'assessments/new', element: <h1>New assessment page</h1> },
        { path: 'assessments/batch', element: <h1>Batch assessment page</h1> },
        { path: 'history', element: <h1>Prediction history page</h1> },
        { path: 'insights', element: <h1>Model insights page</h1> },
        { path: 'system', element: <h1>System information page</h1> },
      ],
    },
  ], { initialEntries: [initialPath] })
}

describe('workspace navigation', () => {
  it('uses a functional logo and Home link to return to the public home', async () => {
    const user = userEvent.setup()
    const router = makeRouter('/workspace/assessments/new')
    render(<RouterProvider router={router} />)

    expect(screen.getByRole('link', { name: 'CrediScope home' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Back to website home' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('heading', { name: 'New assessment page' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'CrediScope home' }))
    expect(await screen.findByRole('heading', { name: 'Public website home' })).toBeInTheDocument()

    await router.navigate('/workspace/history')
    expect(await screen.findByRole('heading', { name: 'Prediction history page' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Back to website home' }))
    expect(await screen.findByRole('heading', { name: 'Public website home' })).toBeInTheDocument()
  })

  it('returns to public home from every nested workspace route using the whole logo', async () => {
    const user = userEvent.setup()
    const router = makeRouter('/workspace')
    render(<RouterProvider router={router} />)

    const paths = [
      '/workspace', '/workspace/assessments/new', '/workspace/assessments/batch',
      '/workspace/history', '/workspace/insights', '/workspace/system',
    ]
    for (const path of paths) {
      await router.navigate(path)
      expect(await screen.findByRole('link', { name: 'CrediScope home' })).toHaveAttribute('href', '/')
      await user.click(screen.getByRole('link', { name: 'CrediScope home' }))
      expect(await screen.findByRole('heading', { name: 'Public website home' })).toBeInTheDocument()
    }
  })

  it('keeps Overview distinct from Home and exposes every workspace destination', async () => {
    const user = userEvent.setup()
    const router = makeRouter('/workspace/assessments/new')
    render(<RouterProvider router={router} />)

    await user.click(screen.getByRole('link', { name: 'Overview' }))
    expect(await screen.findByRole('heading', { name: 'Workspace overview page' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/workspace')

    const routes = [
      ['New Assessment', '/workspace/assessments/new', 'New assessment page'],
      ['Batch Assessment', '/workspace/assessments/batch', 'Batch assessment page'],
      ['Prediction History', '/workspace/history', 'Prediction history page'],
      ['Model Insights', '/workspace/insights', 'Model insights page'],
      ['System Information', '/workspace/system', 'System information page'],
    ] as const
    for (const [label, path, heading] of routes) {
      expect(screen.getByRole('link', { name: label })).toHaveAttribute('href', path)
      await router.navigate(path)
      expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument()
    }
  })

  it('closes the mobile drawer after Home and supports Escape with focus restoration', async () => {
    const user = userEvent.setup()
    const router = makeRouter('/workspace/history')
    render(<RouterProvider router={router} />)

    await user.click(screen.getByRole('button', { name: 'Open navigation' }))
    const panel = screen.getByLabelText('Mobile navigation')
    await user.click(within(panel).getByRole('link', { name: 'Back to website home' }))
    expect(await screen.findByRole('heading', { name: 'Public website home' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Mobile navigation')).not.toBeInTheDocument()

    await router.navigate('/workspace/history')
    expect(await screen.findByRole('heading', { name: 'Prediction history page' })).toBeInTheDocument()
    const openButton = screen.getByRole('button', { name: 'Open navigation' })
    await user.click(openButton)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Close navigation' })).toHaveFocus())
    await user.keyboard('{Escape}')
    expect(screen.queryByLabelText('Mobile navigation')).not.toBeInTheDocument()
    await waitFor(() => expect(openButton).toHaveFocus())
  })

  it('supports browser-style back and forward through workspace routes', async () => {
    const router = makeRouter('/workspace')
    render(<RouterProvider router={router} />)
    expect(await screen.findByRole('heading', { name: 'Workspace overview page' })).toBeInTheDocument()
    await router.navigate('/workspace/assessments/new')
    expect(await screen.findByRole('heading', { name: 'New assessment page' })).toBeInTheDocument()
    await router.navigate(-1)
    expect(await screen.findByRole('heading', { name: 'Workspace overview page' })).toBeInTheDocument()
    await router.navigate(1)
    expect(await screen.findByRole('heading', { name: 'New assessment page' })).toBeInTheDocument()
  })
})
