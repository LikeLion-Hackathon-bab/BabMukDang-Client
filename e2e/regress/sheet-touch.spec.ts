// A-1: 닫힌 공고 시트를 손가락으로 탭하면 열려야 한다.
// 예전에는 touchstart 의 preventDefault 때문에 click 이 생기지 않아 엿보이는 부분을 탭해도 반응이 없었다.
import { expect, test } from '@playwright/test'
import { mockBackend, signIn } from './support'

test.use({ hasTouch: true, isMobile: true })

const HANDLE = 'button[aria-label^="공고 패널"]'

test.beforeEach(async ({ context, page }) => {
    await mockBackend(context)
    await signIn(context)
    await page.goto('/matching')
    await expect(page.locator(HANDLE)).toHaveAttribute('aria-expanded', 'false')
})

async function peekPoint(page: import('@playwright/test').Page) {
    // 손잡이 아래, 닫힌 시트에서 보이는 제목 줄('공고 추가하기')
    const title = page.getByText('공고 추가하기', { exact: true })
    const box = (await title.boundingBox())!
    const vh = page.viewportSize()!.height
    expect(box.y + box.height / 2).toBeLessThan(vh)
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

test('엿보이는 제목 줄을 탭하면 시트가 열린다', async ({ page }) => {
    const pt = await peekPoint(page)
    await page.touchscreen.tap(pt.x, pt.y)
    await expect(page.locator(HANDLE)).toHaveAttribute('aria-expanded', 'true')
})

test('열린 시트 안 빈 곳을 탭해도 닫히지 않는다', async ({ page }) => {
    const pt = await peekPoint(page)
    await page.touchscreen.tap(pt.x, pt.y)
    await expect(page.locator(HANDLE)).toHaveAttribute('aria-expanded', 'true')
    const sheet = (await page.locator('.rounded-t-3xl').boundingBox())!
    await page.touchscreen.tap(sheet.x + 10, sheet.y + 60)
    await page.waitForTimeout(400)
    await expect(page.locator(HANDLE)).toHaveAttribute('aria-expanded', 'true')
})

test('손잡이 탭으로 열고 닫는다', async ({ page }) => {
    const handle = page.locator(HANDLE)
    await handle.tap()
    await expect(handle).toHaveAttribute('aria-expanded', 'true')
    await handle.tap()
    await expect(handle).toHaveAttribute('aria-expanded', 'false')
})
