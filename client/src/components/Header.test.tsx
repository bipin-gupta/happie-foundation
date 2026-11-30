import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderRoute } from '../test/renderRoute'

async function setup() {
  const user = userEvent.setup()
  const result = renderRoute('/')
  const toggle = await screen.findByRole('button', { name: 'Open menu' })
  return { user, toggle, ...result }
}

describe('mobile menu', () => {
  it('is closed by default', async () => {
    const { toggle } = await setup()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('mobile-menu')).toBeNull()
  })

  it('opens and closes with the toggle button', async () => {
    const { user, toggle } = await setup()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(toggle).toHaveAccessibleName('Close menu')
    const menu = document.getElementById('mobile-menu')
    expect(menu).not.toBeNull()
    expect(within(menu!).getByRole('link', { name: 'Volunteer' })).toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(document.getElementById('mobile-menu')).toBeNull()
  })

  it('closes and navigates when a link is clicked', async () => {
    const { user, toggle, router } = await setup()

    await user.click(toggle)
    await user.click(within(document.getElementById('mobile-menu')!).getByRole('link', { name: 'Events' }))

    expect(router.state.location.pathname).toBe('/events')
    expect(document.getElementById('mobile-menu')).toBeNull()
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on Escape', async () => {
    const { user, toggle } = await setup()

    await user.click(toggle)
    await user.keyboard('{Escape}')

    expect(document.getElementById('mobile-menu')).toBeNull()
  })
})
