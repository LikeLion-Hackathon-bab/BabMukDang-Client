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
    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible()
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

test('다른 곳에서 먼저 가입을 마쳐 저장이 409로 막히면 홈으로 보내고 알린다', async ({
    context,
    page
}) => {
    let posts = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/onboarding') {
            posts++
            return json(
                route,
                { code: 'ONBOARDING_ALREADY_DONE', message: '이미 가입했어요' },
                409
            )
        }
    })
    await context.addInitScript(() => {
        if (sessionStorage.getItem('regress-signed-in')) return
        sessionStorage.setItem('regress-signed-in', '1')
        localStorage.setItem(
            'auth-storage',
            JSON.stringify({
                state: {
                    accessToken: 'token-9',
                    userId: '9',
                    username: null,
                    profile: {
                        profileImageUrl: null,
                        userName: null,
                        bio: null,
                        meetingCount: 0
                    }
                },
                version: 1
            })
        )
    })
    await page.goto('/onboarding')
    await page.getByLabel('이름 (6자 이내)').fill('새친구')
    await page.getByRole('button', { name: '다음' }).click()
    await expect(
        page.getByRole('heading', { name: /좋아하는 메뉴와 테마/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/')
    await expect(
        page.getByText('이미 가입을 마친 계정이에요. 홈으로 이동했어요.')
    ).toBeVisible()
    expect(posts).toBe(1)
})
