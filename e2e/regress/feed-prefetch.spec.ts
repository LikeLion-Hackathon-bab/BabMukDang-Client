import { expect, test, type BrowserContext } from '@playwright/test'
import { json, kstAfter, mockBackend, ok } from './support'

// 홈 피드 첫 쪽을 앱 JS 보다 먼저 요청하고(public/feed-prefetch.js) 앱이 그 결과를 쓴다(C-PF8).
// 같은 요청을 두 번 보내지 않고, 401 이면 앱이 평소대로 갱신한 뒤 다시 받는다.
const b64url = (o: object) =>
    Buffer.from(JSON.stringify(o)).toString('base64url')
const jwt = (sub: string, ttlSec: number, nonce = '') => {
    const iat = Math.floor(Date.now() / 1000)
    return `${b64url({ alg: 'HS384' })}.${b64url({ sub, iat, exp: iat + ttlSec, nonce })}.sig`
}
const feed = {
    content: [
        {
            articleId: 501,
            authorId: 2,
            authorUsername: '최서연',
            imageUrl: 'http://cdn.regress.test/uploads/a.jpg',
            mealDate: kstAfter(0).slice(0, 10),
            mealTime: '12:00:00',
            restaurantName: null,
            likeCount: 0,
            commentCount: 0,
            likedByMe: false,
            createdAt: kstAfter(-30),
            expiresAt: kstAfter(600),
            taggedMemberIds: [],
            editedAt: null,
            visibility: 'FRIENDS'
        }
    ],
    number: 0,
    size: 10,
    first: true,
    last: true,
    empty: false,
    numberOfElements: 1,
    totalElements: 1,
    totalPages: 1
}

// 가짜 JWT 는 support.ts 의 PEOPLE 토큰이 아니라 가입 전 회원으로 보인다. 가입을 마친 회원으로 답한다
const onboarded = {
    onboardedAt: kstAfter(-60 * 24),
    lastUpdatedAt: kstAfter(-60 * 24),
    revision: 1
}

async function signInWith(context: BrowserContext, token: string) {
    await context.addInitScript(token => {
        if (sessionStorage.getItem('regress-signed-in')) return
        sessionStorage.setItem('regress-signed-in', '1')
        localStorage.setItem(
            'auth-storage',
            JSON.stringify({
                state: { accessToken: token, userId: '1', username: '김민준' },
                version: 1
            })
        )
    }, token)
}

test('홈 피드 첫 쪽은 한 번만 받고, 미리 받은 결과로 그린다', async ({
    context,
    page
}) => {
    const token = jwt('1', 3600)
    const homeCalls: (string | null)[] = []
    const kinds: string[] = []
    page.on('request', req => {
        if (req.url().includes('/articles/home')) kinds.push(req.resourceType())
    })
    await mockBackend(context, (route, { path, token }) => {
        if (path === '/api/v1/preferences/me/meta')
            return json(route, onboarded)
        if (path === '/api/v1/articles/home') {
            homeCalls.push(token)
            return json(route, feed)
        }
    })
    await signInWith(context, token)
    await page.goto('/')
    await expect(page.getByText('최서연').first()).toBeVisible()
    await page.waitForTimeout(1000)
    expect(homeCalls).toEqual([token])
    // 앱(axios)은 XHR 로 보낸다. fetch 한 번이면 미리 받은 결과를 쓴 것이다
    expect(kinds).toEqual(['fetch'])
})

test('미리 받기가 401 이면 앱이 갱신하고 다시 받아 그린다', async ({
    context,
    page
}) => {
    const stale = jwt('1', 3600, 'stale')
    const fresh = jwt('1', 3600, 'fresh')
    const homeCalls: (string | null)[] = []
    await mockBackend(context, (route, { path, token }) => {
        if (path === '/api/v1/preferences/me/meta')
            return json(route, onboarded)
        if (path === '/api/v1/auth/refresh')
            return json(
                route,
                ok({ accessToken: fresh, accessTokenMaxAge: 3600 })
            )
        if (path === '/api/v1/articles/home') {
            homeCalls.push(token)
            if (token !== fresh)
                return json(route, { code: 401, message: 'expired' }, 401)
            return json(route, feed)
        }
    })
    await signInWith(context, stale)
    await page.goto('/')
    await expect(page.getByText('최서연').first()).toBeVisible()
    await expect(page).not.toHaveURL(/\/login/)
    expect(homeCalls.at(-1)).toBe(fresh)
})

// 첫 카드 사진(LCP)을 피드 미리 받기 직후에 preload 한다(C-SP1). img 와 같은 요청이라 사진은 한 번만 받는다.
test('첫 카드 사진을 미리 받고, 카드가 그려져도 다시 받지 않는다', async ({
    context,
    page,
    baseURL
}) => {
    const token = jwt('1', 3600)
    // 사진은 dev 서버의 정적 파일을 쓴다. 다른 API 를 route 로 가짜 응답하면 Playwright 가 캐시를 끄고,
    // 옛 Chromium 은 그때 preload 를 img 에 넘기지 않고 다시 받는다(CI 139). 그래서 요청 수 대신
    // 브라우저가 "preload 를 못 썼다"고 남기는 경고가 없는지 본다. 속성이 어긋나면 어느 버전이든 이 경고가 뜬다.
    const photoUrl = `${baseURL}/og-image.png?feed=501`
    const photoFeed = {
        ...feed,
        content: [{ ...feed.content[0], imageUrl: photoUrl }]
    }
    const preloadWarnings: string[] = []
    page.on('console', msg => {
        const text = msg.text()
        if (/preload/i.test(text) && text.includes('og-image.png'))
            preloadWarnings.push(text)
    })
    await mockBackend(context, (route, { path }) => {
        if (path === '/api/v1/preferences/me/meta')
            return json(route, onboarded)
        if (path === '/api/v1/articles/home') return json(route, photoFeed)
    })
    await signInWith(context, token)
    await page.goto('/')
    const photo = page.getByRole('img', { name: '밥 인증 사진' }).first()
    await expect(photo).toBeVisible()
    await expect
        .poll(() => photo.evaluate(img => (img as HTMLImageElement).complete))
        .toBe(true)
    const preload = page.locator('link[rel="preload"][as="image"]')
    await expect(preload).toHaveCount(1)
    await expect(preload).toHaveAttribute('href', photoUrl)
    await expect(preload).toHaveAttribute('fetchpriority', 'high')
    await page.waitForTimeout(500)
    expect(preloadWarnings).toEqual([])
})

test('홈이 아니면 사진을 미리 받지 않는다', async ({ context, page }) => {
    const token = jwt('1', 3600)
    await mockBackend(context, (route, { path }) => {
        if (path === '/api/v1/preferences/me/meta')
            return json(route, onboarded)
        if (path === '/api/v1/articles/home') return json(route, feed)
    })
    await signInWith(context, token)
    await page.goto('/profile')
    await page.waitForTimeout(1000)
    await expect(
        page.locator('link[rel="preload"][as="image"][data-feed-photo]')
    ).toHaveCount(0)
})
