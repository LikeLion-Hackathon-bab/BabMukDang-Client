// 받은 초대 코드 "등록"을 같은 순간 두 번 누르면 요청이 두 번 나갔다.
// 첫 요청은 성공하고 둘째가 409 를 받아, 등록됐는데도 "이미 사용된 초대 코드예요."가 보였다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

test('초대 코드 등록을 두 번 눌러도 한 번만 보내고 성공 안내가 남는다', async ({
    context,
    page
}) => {
    let calls = 0
    await mockBackend(context, async (route, { method, path }) => {
        // 내 밥그릇 화면이 읽는 챌린지 현황
        if (method === 'GET' && path === '/api/v1/challenges/me')
            return json(
                route,
                ok({
                    week: { days: Array(7).fill(false), completed: 0, goal: 7 },
                    month: { count: 0, goal: 20 },
                    weekRewardAvailable: false,
                    monthRewardAvailable: false
                })
            )
        if (method === 'POST' && path === '/api/v1/referrals/redeem') {
            calls += 1
            await new Promise(r => setTimeout(r, 300))
            // 서버는 같은 회원의 둘째 등록을 409 로 거절한다
            if (calls > 1)
                return json(
                    route,
                    { code: 'REFERRAL_ALREADY_USED', message: '이미 사용' },
                    409
                )
            return route
                .fulfill({
                    status: 204,
                    headers: {
                        'access-control-allow-origin':
                            route.request().headers().origin || '*',
                        'access-control-allow-credentials': 'true'
                    }
                })
                .then(() => true)
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/profile')
    await page.getByText('친구 초대하기', { exact: true }).click()
    await page.getByPlaceholder('초대 코드를 입력해 주세요.').fill('ABCDE12345')
    await page
        .getByRole('button', { name: '등록', exact: true })
        .evaluate((el: HTMLElement) => {
            el.click()
            el.click()
        })

    await expect(page.getByText('초대 코드를 등록했어요.')).toBeVisible()
    await page.waitForTimeout(600)
    expect(calls).toBe(1)
    await expect(page.getByText('초대 코드를 등록했어요.')).toBeVisible()
})
