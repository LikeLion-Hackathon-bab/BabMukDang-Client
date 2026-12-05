// 카카오 로그인만 하고 가입 입력을 끝내지 않은 회원이 주소로 홈·매칭·내 밥그릇을 열 수 있었다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, signIn } from './support'

const notOnboarded = async (
    route: Parameters<typeof json>[0],
    { method, path }: { method: string; path: string }
) => {
    if (method === 'GET' && path === '/api/v1/preferences/me/meta')
        return json(route, {
            onboardedAt: null,
            lastUpdatedAt: null,
            revision: 0
        })
}

test('가입 입력을 마치지 않은 회원이 홈·매칭·내 밥그릇을 열면 가입 화면으로 간다', async ({
    context,
    page
}) => {
    await mockBackend(context, notOnboarded)
    await signIn(context, 'token-1')
    for (const path of ['/', '/matching', '/profile']) {
        await page.goto(path)
        await page.waitForURL(url => url.pathname === '/onboarding')
        await expect(page.getByText('프로필을 만들어 주세요!')).toBeVisible()
    }
})

test('가입을 마친 회원은 그대로 홈을 본다', async ({ context, page }) => {
    await mockBackend(context)
    await signIn(context, 'token-1')
    await page.goto('/')
    await page.waitForTimeout(1500)
    expect(new URL(page.url()).pathname).toBe('/')
})

test('가입 여부 확인이 실패하면 막지 않는다', async ({ context, page }) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/preferences/me/meta')
            return json(route, { code: 'SERVER', message: '오류' }, 500)
    })
    await signIn(context, 'token-1')
    await page.goto('/')
    await page.waitForTimeout(2500)
    expect(new URL(page.url()).pathname).toBe('/')
})
