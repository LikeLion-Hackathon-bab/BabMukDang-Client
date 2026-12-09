import { expect, test } from '@playwright/test'
import { json, mockBackend, ok } from './support'

// 탭 두 개가 만료된 토큰으로 동시에 열리면 갱신(/auth/refresh)을 한 번만 보낸다(C-BV1).
// Spring 은 refresh 토큰을 회전한다. 두 탭이 같은 쿠키로 갱신하면 늦은 쪽이 두 번 전 토큰이 되어 401 을 받고 로그아웃됐다.
const b64url = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (sub: string, ttlSec: number) => {
    const iat = Math.floor(Date.now() / 1000)
    return `${b64url({ alg: 'HS384' })}.${b64url({ sub, iat, exp: iat + ttlSec })}.sig`
}

test('만료된 토큰으로 두 탭을 동시에 열어도 갱신은 한 번만 나간다', async ({
    context
}) => {
    const expired = jwt('1', -10)
    const fresh = jwt('1', 3600)
    let refreshCalls = 0
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/auth/refresh') {
            refreshCalls += 1
            // 두 번째 탭이 첫 갱신이 끝나기 전에 갱신을 시작하도록 응답을 늦춘다
            await new Promise(r => setTimeout(r, 1500))
            if (refreshCalls > 1)
                return json(route, { code: 401, message: 'replayed' }, 401)
            return json(
                route,
                ok({ accessToken: fresh, accessTokenMaxAge: 3600 })
            )
        }
    })
    await context.addInitScript(
        ({ expired }) => {
            if (localStorage.getItem('regress-seeded')) return
            localStorage.setItem('regress-seeded', '1')
            localStorage.setItem(
                'auth-storage',
                JSON.stringify({
                    state: {
                        accessToken: expired,
                        userId: '1',
                        username: '김민준'
                    },
                    version: 1
                })
            )
        },
        { expired }
    )
    const a = await context.newPage()
    const b = await context.newPage()
    await Promise.all([a.goto('/'), b.goto('/')])
    const stored = (p: typeof a) =>
        p.evaluate(
            () =>
                JSON.parse(localStorage.getItem('auth-storage') || '{}')?.state
                    ?.accessToken ?? null
        )
    await expect.poll(() => stored(a), { timeout: 10_000 }).toBe(fresh)
    // 두 번째 탭의 갱신이 있었다면 끝날 때까지 기다린 뒤 센다
    await a.waitForTimeout(2500)
    expect(refreshCalls).toBe(1)
    expect(await stored(b)).toBe(fresh)
    await expect(a).not.toHaveURL(/\/login/)
    await expect(b).not.toHaveURL(/\/login/)
})
