import { expect, test, type Locator, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const accounts = {
  'student.one': '/dashboard',
  'admin.northbridge': '/admin/college',
  'driver.one': '/driver',
  'parent.one': '/parent',
  'operator.one': '/operator',
  'admin.eastfield': '/admin/partner',
  'public.transport': '/admin/public-transport',
  'super.admin': '/admin/system',
}

async function login(page: Page, account: keyof typeof accounts | 'driver.demo2') {
  const destination = account === 'driver.demo2' ? '/driver' : accounts[account]
  const result = await page.request.post('/api/auth/login', {
    data: { email: account + '@routebridge.demo', password: '12345678' },
  })
  expect(result.ok()).toBeTruthy()
  expect((await result.json()).redirectTo).toBe(destination)
  await page.goto(destination)
  await expect(page.locator('h1')).toBeVisible()
}

async function checkFailedSave(form: Locator, field: string, submit: Locator, message: string) {
  const input = form.locator('input[name="' + field + '"]')
  const original = await input.inputValue()
  const replace = (value: string) => input.evaluate((element: HTMLInputElement, id) => { element.value = id }, value)
  await replace('ffffffff-ffff-4fff-8fff-ffffffffffff')
  await submit.click()
  await expect(form.getByRole('alert')).toContainText(message)
  await replace(original)
}

async function resetDemo(page: Page) {
  await page.getByRole('button', { name: 'Reset local demo data' }).click()
  await page.getByRole('button', { name: 'Confirm reset' }).click()
  await expect(page.getByText('Demo data restored.')).toBeVisible()
}

async function reportMiss(page: Page) {
  await page.goto('/missed-bus')
  await page.locator('#pickupStopId').click()
  await page.getByRole('option', { name: /Eastfield Main Gate/ }).click()
  await page.getByLabel('What happened?').fill('Traffic delayed the connection.')
  await page.getByRole('button', { name: 'Submit missed-bus request' }).click()
  await expect(page.getByText('Recommended alternatives')).toBeVisible()
  await expect(page.getByText('Eastfield Campus Link', { exact: true })).toBeVisible()
  await expect(page.getByText('Eastfield Main Corridor', { exact: true })).toHaveCount(0)
}

test('two demo resets, regular and emergency booking, boarding and parent updates', async ({ browser, page }) => {
  await login(page, 'super.admin')
  const student = await browser.newPage()
  const admin = await browser.newPage()
  const driver = await browser.newPage()
  const parent = await browser.newPage()
  for (const emergency of [false, true]) {
    await resetDemo(page)
    await login(student, 'student.one')
    await reportMiss(student)
    const route = emergency ? 'Northbridge Emergency Shuttle' : 'Northbridge Express Corridor'
    const offer = student.locator('article').filter({ hasText: route })
    if (emergency) {
      await offer.getByRole('button', { name: 'Request admin approval' }).click()
      await expect(offer).toContainText('Waiting for college approval')
      await login(admin, 'admin.northbridge')
      const card = admin.locator('.emergency-card')
      await expect(card).toContainText('Civic Center Stop')
      const approve = card.getByRole('button', { name: 'Approve', exact: true })
      await card.getByPlaceholder('Decision notes').fill('Pickup checked')
      await checkFailedSave(card, 'approvalId', approve, 'Could not save the decision')
      await expect(card.getByPlaceholder('Decision notes')).toHaveValue('Pickup checked')
      await approve.click()
      await expect(card).toHaveCount(0)
    } else {
      await offer.getByRole('button', { name: 'Request this seat' }).click()
      await expect(offer.getByText('Cancel booking')).toBeVisible()
      await expect(student.getByText('Close request')).toHaveCount(0)
      await student.goto('/dashboard')
      await expect(student.getByText('Awaiting approval', { exact: true }).first()).toBeVisible()
      await login(admin, 'admin.northbridge')
      await admin.goto('/admin/requests')
      await admin.getByText('Approve and reserve seat').click()
      await expect(admin.getByText('Approve and reserve seat')).toHaveCount(0)
    }
    await student.goto('/dashboard')
    await expect(student.getByText('Alternative transport arranged')).toBeVisible()
    await login(driver, 'driver.one')
    const trip = driver.locator('section.panel').filter({ hasText: route })
    await expect(trip.getByText('Aarav Khan')).toHaveCount(1)
    await trip.getByText('Start trip and boarding').click()
    await expect(trip.getByText('Complete trip', { exact: true })).toBeVisible()
    await trip.locator('[name=progressPercent]').fill('30')
    await trip.locator('[name=delayMinutes]').fill('5')
    const progress = trip.locator('form').filter({ hasText: 'Update progress' })
    await checkFailedSave(progress, 'tripId', progress.getByText('Update progress'), 'Could not update progress')
    await expect(progress.locator('[name=delayMinutes]')).toHaveValue('5')
    await progress.getByRole('button', { name: 'Update progress' }).click()
    await expect(trip.getByText(/Progress 30% .* Delay 5 minutes/)).toBeVisible()
    await student.goto('/dashboard')
    await expect(student.getByText('5 min', { exact: true }).first()).toBeVisible()
    await trip.getByText('Mark boarded').click()
    await trip.getByText('Mark dropped off').click()
    await expect(trip.getByText('No approved passengers', { exact: true })).toBeVisible()
    await trip.getByText('Complete trip', { exact: true }).click()
    await expect(trip.getByText('Complete trip', { exact: true })).toHaveCount(0)
    await student.goto('/dashboard')
    await expect(student.getByText('Alternative transport arranged')).toHaveCount(0)
    await page.goto('/admin/audit')
    const action = emergency ? 'emergency transport approved' : 'booking approved'
    await expect(page.getByText(action, { exact: true }).first()).toBeVisible()
    await page.goto('/admin/system')
    await student.goto('/bookings')
    const incident = student.locator('form').filter({ hasText: 'Report an incident' })
    await incident.getByPlaceholder('Incident type').fill('Delay')
    await incident.getByPlaceholder('What happened?').fill('Late')
    await incident.getByText('Report incident', { exact: true }).click()
    await expect(incident.getByRole('alert')).toContainText('description')
    await expect(incident.getByPlaceholder('What happened?')).toHaveValue('Late')
    await incident.getByPlaceholder('What happened?').fill('Late connection')
    await incident.getByText('Report incident', { exact: true }).click()
    await expect(incident.getByPlaceholder('What happened?')).toHaveValue('')
    await login(parent, 'parent.one')
    await parent.goto('/notifications')
    await expect(parent.getByText('Student boarded', { exact: true })).toBeVisible()
    await expect(parent.getByText('Trip completed', { exact: true }).first()).toBeVisible()
    const notice = parent.locator('article').filter({ hasText: 'Student boarded' }).first()
    const markRead = notice.getByRole('button', { name: 'Mark notification as read' })
    await checkFailedSave(notice, 'notificationId', markRead, 'Could not mark the notification')
    await markRead.click()
    await expect(notice.getByText('Read', { exact: true })).toBeVisible()
    await student.goto('/missed-bus')
    await expect(student.getByText('Submit a missed-bus request')).toBeVisible()
  }
})

test('workspaces fit phone, tablet and desktop with all theme settings', async ({ page }) => {
  test.setTimeout(180000)
  for (const account of Object.keys(accounts) as Array<keyof typeof accounts>) {
    await login(page, account)
    if (account === 'student.one') {
      await page.route('https://*.tile.openstreetmap.org/**', route => route.abort())
      await page.goto('/routes/50000000-0000-0000-0000-000000000001')
      await expect(page.getByText(/Street map unavailable/)).toBeVisible()
      await expect(page.locator('.route-stop-marker').first()).toBeVisible()
      await expect(page.locator('.rb-map-label')).toContainText('mapped stops')
      await page.goto(accounts[account])
    }
    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 880 })
      if (width === 390) {
        const menu = page.getByRole('button', { name: 'Open navigation menu' })
        await menu.press('Enter')
        const dialog = page.getByRole('dialog')
        const close = dialog.getByRole('button', { name: 'Close navigation menu' })
        await expect(close).toBeFocused()
        await page.keyboard.press('Shift+Tab')
        await expect(dialog.getByRole('link').last()).toBeFocused()
        await page.keyboard.press('Tab')
        await expect(close).toBeFocused()
        await page.keyboard.press('Escape')
        await expect(menu).toBeFocused()
      }
      const trigger = page.getByRole('button', { name: /Color theme/ })
      await trigger.press('Enter')
      await expect(page.getByRole('menuitemradio').first()).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(trigger).toBeFocused()
      for (const theme of ['dark', 'light', 'system']) {
        await trigger.click()
        await page.getByRole('menuitemradio', { name: new RegExp(theme, 'i') }).first().click()
        await expect(page.locator('html')).toHaveAttribute('data-theme-mode', theme)
        if (width !== 768 && theme !== 'system') {
          const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
          const issues = violations.flatMap(rule => rule.nodes.map(node => [rule.id, node.html.slice(0, 95), node.failureSummary]))
          expect.soft(issues, account + ' ' + theme).toEqual([])
        }
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
        expect.soft(overflow, account + ' at ' + width + ' in ' + theme).toBeLessThanOrEqual(1)
      }
    }
  }
})

test('registration, verification, cancellation, rejection, partner no-show and inactive access', async ({ browser, page }) => {
  await login(page, 'super.admin')
  await resetDemo(page)
  const admin = await browser.newPage()
  const student = await browser.newPage()
  const driver = await browser.newPage()
  const signup = await student.request.post('/api/auth/register', {
    data: {
      email: 'workflow@routebridge.demo', password: 'local-student-test', fullName: 'Workflow Student',
      studentNumber: 'DEMO-127', collegeId: '20000000-0000-0000-0000-000000000001',
    },
  })
  expect(signup.ok()).toBeTruthy()
  await student.goto('/dashboard')
  await expect(student).toHaveURL(/verification-pending/)
  await login(admin, 'admin.northbridge')
  const partnership = admin.locator('article').filter({ has: admin.locator('[name=partnershipId]') }).first()
  const decision = partnership.locator('.custom-select-trigger')
  await decision.press('Enter')
  await admin.keyboard.press('End')
  await admin.keyboard.press('Escape')
  await expect(decision).toHaveText('Approve')
  await decision.press('Enter')
  await admin.keyboard.press('End')
  await admin.keyboard.press('Enter')
  await expect(decision).toHaveText('Suspend')
  const update = partnership.getByRole('button', { name: 'Update' })
  await checkFailedSave(partnership, 'partnershipId', update, 'Could not update the partnership')
  await expect(decision).toHaveText('Suspend')
  await update.click()
  await expect(partnership.locator('.badge')).toHaveText('suspended')
  await decision.press('Enter')
  await admin.keyboard.press('Home')
  await admin.keyboard.press('Enter')
  await update.click()
  await expect(partnership.locator('.badge')).toHaveText('active')
  await admin.goto('/admin/verification')
  const record = admin.locator('article').filter({ hasText: 'Workflow Student' })
  await record.getByText('Approve', { exact: true }).click()
  await expect(record.getByText('verified', { exact: true })).toBeVisible()
  await student.goto('/dashboard')
  await expect(student.locator('h1')).toHaveText('Student dashboard')
  await reportMiss(student)
  const express = student.locator('article').filter({ hasText: 'Northbridge Express Corridor' })
  await express.getByText('Request this seat').click()
  await express.getByText('Cancel booking').click()
  await expect(express.getByText('Request this seat')).toBeVisible()
  await express.getByText('Request this seat').click()
  await expect(express.getByText('Cancel booking')).toBeVisible()
  await admin.goto('/admin/requests')
  await admin.getByPlaceholder('Reason for rejection').fill('Pickup unavailable')
  await admin.getByText('Reject request').click()
  await expect(admin.getByText('Reject request')).toHaveCount(0)
  await student.goto('/bookings')
  await expect(student.getByText(/Reason: Pickup unavailable/)).toBeVisible()
  await student.goto('/missed-bus')
  await student.getByRole('button', { name: 'Close request' }).click()
  await expect(student.getByText('Submit a missed-bus request')).toBeVisible()
  await reportMiss(student)
  const partner = student.locator('article').filter({ hasText: 'Eastfield Campus Link' })
  await partner.getByText('Request this seat').click()
  await expect(partner.getByText('Cancel booking')).toBeVisible()
  await admin.reload()
  await admin.getByText('Approve and reserve seat').click()
  await expect(admin.getByText('Approve and reserve seat')).toHaveCount(0)
  await login(driver, 'driver.demo2')
  const trip = driver.locator('section.panel').filter({ hasText: 'Eastfield Campus Link' })
  await trip.getByText('Start trip and boarding').click()
  await trip.getByText('Mark no-show').click()
  await expect(trip.getByText('No approved passengers', { exact: true })).toBeVisible()
  await student.goto('/bookings')
  await expect(student.getByText(/no.show/i).first()).toBeVisible()
  await page.reload()
  const account = page.locator('article').filter({ hasText: 'workflow@routebridge.demo' })
  await account.getByRole('button', { name: 'Active', exact: true }).click()
  await account.getByRole('option', { name: 'Inactive' }).click()
  const saved = page.waitForResponse((response) => response.request().method() === 'POST')
  await account.getByText('Update', { exact: true }).click()
  await saved
  await student.goto('/dashboard')
  await expect(student).toHaveURL(/account-pending.*inactive/)
})
