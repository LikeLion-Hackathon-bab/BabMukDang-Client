// A-08: 로그인 전에 초대 링크를 열면 세션 복구 실패(refresh 401)가 곧바로 로그인 화면으로 보내
// 초대 도착 화면이 사라졌다. 새 서버(미리보기 API)와 옛 서버(경로 없음 → 401) 모두 도착 화면에 남는다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok } from './support'

test('로그인 전: 초대한 사람을 보여 주고 로그인 화면으로 넘어가지 않는다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/referrals/preview')
            return json(route, ok({ inviterName: '김서윤', status: 'VALID' }))
    })
    await page.goto('/invite?code=ab12cd34ef')
    await expect(
        page.getByRole('heading', { name: '김서윤님이 밥먹댕에 초대했어요' })
    ).toBeVisible()
    // 세션 복구가 실패한 뒤에도 그대로 남는다
    await page.waitForTimeout(1000)
    expect(new URL(page.url()).pathname).toBe('/invite')
    expect(
        await page.evaluate(() => localStorage.getItem('pendingReferralCode'))
    ).toContain('AB12CD34EF')
})

test('옛 서버(미리보기 없음, 401): 일반 문구로 남고 코드는 보관한다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/referrals/preview')
            return json(route, { code: 401, message: 'Unauthorized' }, 401)
    })
    await page.goto('/invite?code=AB12CD34EF')
    await expect(
        page.getByRole('heading', { name: '친구가 밥먹댕에 초대했어요' })
    ).toBeVisible()
    await page.waitForTimeout(1000)
    expect(new URL(page.url()).pathname).toBe('/invite')
    expect(
        await page.evaluate(() => localStorage.getItem('pendingReferralCode'))
    ).toContain('AB12CD34EF')
})

test('다른 화면은 지금처럼 로그인 화면으로 보낸다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await page.goto('/profile')
    await page.waitForURL(url => url.pathname === '/login')
})
