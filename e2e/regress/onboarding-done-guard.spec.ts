// A-03: 가입을 마친 회원이 주소·뒤로 가기로 가입 단계에 다시 들어와 온보딩을 또 저장할 수 있었다.
import { expect, test } from '@playwright/test'
import { agreementStatus, json, mockBackend, ok, signIn } from './support'

test('가입을 마친 회원이 가입 입력 화면을 열면 홈으로 간다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await signIn(context, 'token-1')
    for (const path of [
        '/onboarding',
        '/prefer-menu',
        '/allergic-menu',
        '/onboarding/terms'
    ]) {
        await page.goto(path)
        await page.waitForURL(url => url.pathname === '/')
    }
})

test('가입 완료 화면은 그대로 열린다', async ({ context, page }) => {
    await mockBackend(context)
    await signIn(context, 'token-1')
    await page.goto('/finish-register')
    await expect(page.getByText('맛있는 하루 되세요!')).toBeVisible()
    await page.waitForTimeout(1000)
    expect(new URL(page.url()).pathname).toBe('/finish-register')
})

test('약관이 바뀐 기존 회원은 약관 동의 화면에 남는다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/members/me/agreements')
            return json(route, ok(agreementStatus(['AGE_14', 'PRIVACY'])))
    })
    await signIn(context, 'token-1')
    await page.goto('/')
    await page.waitForURL(url => url.pathname === '/onboarding/terms')
    await page.waitForTimeout(1000)
    expect(new URL(page.url()).pathname).toBe('/onboarding/terms')
})
