// D1: 시연 계정 A 로 들어와 있던 기기에서 계정 B 로 바꿔 들어오면 B 로 보여야 한다.
//     예전에는 토큰만 바꾸고 userId·이름이 남아 화면이 계속 A 로 동작했다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

test('김민준으로 있다가 최서연으로 바꿔 들어오면 최서연으로 보인다', async ({
    context,
    page
}) => {
    const demoCalls: unknown[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/auth/demo-login') {
            const body = route.request().postDataJSON() as {
                secret: string
                account: number
            }
            demoCalls.push(body)
            return json(
                route,
                ok({
                    accessToken: `token-${body.account}`,
                    signupRequired: false
                })
            )
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/login')
    await page.getByRole('button', { name: '시연 계정으로 시작' }).click()
    const sheet = page.getByRole('dialog', { name: '시연 계정으로 시작' })
    await sheet.getByLabel('시연 코드').fill('demo-secret')
    await sheet.getByText('최서연').click()
    await sheet.getByRole('button', { name: '시작하기' }).click()

    await page.waitForURL(url => url.pathname === '/')
    expect(demoCalls).toEqual([{ secret: 'demo-secret', account: 2 }])
    await expect
        .poll(async () =>
            page.evaluate(() => {
                const s = JSON.parse(
                    localStorage.getItem('auth-storage') || '{}'
                )
                return [
                    s.state?.accessToken,
                    s.state?.userId,
                    s.state?.username
                ]
            })
        )
        .toEqual(['token-2', '2', '최서연'])

    // 화면에서도 확인: 초대장 미리보기의 보낸 사람 이름은 내 이름(username)이다
    await page.goto('/send-invitation/3')
    await expect(page.getByText(/최서연/).first()).toBeVisible()
    await expect(page.getByText(/김민준/)).toHaveCount(0)
})
