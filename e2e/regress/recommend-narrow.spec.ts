// E2E-10: 추천·메뉴 직접 고르기·주변 식당·지난 추천 화면이 320px 폭에서 가로로 넘치지 않고,
// 누르는 버튼·링크는 44px 이상이다. 추천 서버 503 이면 직접 찾기 길을 보인다.
import { expect, test, type Page } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const LONG = '아주아주긴이름의매콤달콤치즈불닭볶음김치찌개정식세트'
const reco = {
    recommendationId: 7,
    recentMode: 'PENALIZE',
    cached: false,
    createdAt: '2026-11-29T12:00:00',
    items: [
        { code: 'A', label: LONG, score: 0.9, reasons: ['좋아하는 맛이에요'] },
        {
            code: 'B',
            label: '비빔밥',
            score: 0.8,
            reasons: ['최근에 먹은 메뉴예요', LONG],
            recent: true
        }
    ],
    excludedCodes: []
}

async function noOverflow(page: Page) {
    const { scroll, client } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth
    }))
    expect(scroll).toBeLessThanOrEqual(client)
    const small = await page.evaluate(() =>
        Array.from(
            document.querySelectorAll<HTMLElement>(
                'main button, main a, #root button:not([aria-label="뒤로 가기"]), #root a'
            )
        )
            .filter(el => el.offsetParent !== null)
            .filter(el => el.closest('nav') === null)
            .filter(el => el.closest('header') === null)
            .map(el => ({
                text: el.textContent?.trim() || el.getAttribute('aria-label'),
                h: el.getBoundingClientRect().height
            }))
            .filter(x => x.h < 44)
    )
    expect(small).toEqual([])
}

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
})

test('추천 화면: 긴 메뉴 이름도 넘치지 않고, 고르면 주변 식당 찾기가 나온다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { path, method }) => {
        if (path === '/api/v1/recommendations/me') return json(route, ok(reco))
        if (path === '/api/v1/recommendations/7/selection' && method === 'POST')
            return json(
                route,
                ok({
                    ...reco,
                    selected: { code: 'A', label: LONG, selectedAt: 'x' },
                    feedback: { notInterested: [], rating: null }
                })
            )
    })
    await signIn(context)
    await page.goto('/recommend')
    await expect(page.getByText('최근에 먹었어요')).toBeVisible()
    await page.getByRole('button', { name: `${LONG} 이걸로 할래요` }).click()
    await expect(
        page.getByRole('link', { name: '이 메뉴 파는 주변 식당 찾기' })
    ).toBeVisible()
    await noOverflow(page)
})

test('추천 서버 503: 안내와 메뉴 직접 고르기·주변 식당 찾기', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/recommendations/me')
            return json(
                route,
                { code: 503, message: '메뉴 추천 서버에 연결하지 못했어요.' },
                503
            )
    })
    await signIn(context)
    await page.goto('/recommend')
    await expect(page.getByRole('alert')).toContainText(
        '메뉴 추천 서버에 연결하지 못했어요.'
    )
    await noOverflow(page)
    await page.getByRole('link', { name: '메뉴 직접 고르기' }).click()
    await expect(page).toHaveURL(/\/recommend\/menus$/)
    // CDN 이 막혀 있어 사진 목록은 실패한다. 이름을 직접 써서 찾을 수 있다.
    await expect(page.getByRole('alert')).toContainText(
        '메뉴 사진을 불러오지 못했어요'
    )
    await page.getByLabel('메뉴 이름').fill(LONG)
    await noOverflow(page)
    await page
        .getByRole('button', { name: `'${LONG}' 파는 주변 식당 찾기` })
        .click()
    await expect(page).toHaveURL(/\/recommend\/places\?menu=/)
    await expect(page.getByLabel('메뉴 이름')).toHaveValue(LONG)
    await noOverflow(page)
})

test('지난 추천: 320px', async ({ context, page }) => {
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/recommendations/me/history')
            return json(
                route,
                ok({
                    content: [
                        {
                            recommendationId: 1,
                            createdAt: '2026-11-29T12:05:00',
                            recentMode: 'EXCLUDE',
                            topLabel: LONG,
                            itemCount: 5,
                            selected: { code: 'A', label: LONG },
                            rating: 'GOOD'
                        }
                    ],
                    number: 0,
                    last: true,
                    totalElements: 1
                })
            )
    })
    await signIn(context)
    await page.goto('/recommend/history')
    await expect(page.getByRole('list', { name: '추천 기록' })).toBeVisible()
    await noOverflow(page)
})
