// 카카오 사진 제공에 동의하고 가입해도 온보딩 화면에 회색 기본 사진만 보였다.
// 저장할 때도 사진을 안 고르면 서버가 카카오 사진을 지웠다(TimeToEat #360).
// 온보딩 첫 화면은 가입 때 받은 사진을 보여 주고, 새로 고르지 않으면 사진 주소를 보내지 않는다.
import { expect, test, type Page } from '@playwright/test'
import { json, mockBackend, ok } from './support'

const KAKAO = 'https://k.kakaocdn.net/dn/regress/img_640x640.jpg'
const PIXEL = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64'
)

async function newMember(page: Page) {
    await page.context().addInitScript(() => {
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
}

async function setup(page: Page, kakaoImage: string | null) {
    const posts: Record<string, unknown>[] = []
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/members/me/profile')
            return json(
                route,
                ok({
                    memberId: 9,
                    userName: '밥먹댕 친구',
                    profileImageUrl: kakaoImage,
                    bio: null,
                    meetingCount: 0
                })
            )
        if (method === 'POST' && path === '/api/v1/onboarding') {
            posts.push(route.request().postDataJSON())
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
    await page
        .context()
        .route(/^https:\/\/k\.kakaocdn\.net\//, route =>
            route.fulfill({ contentType: 'image/png', body: PIXEL })
        )
    await newMember(page)
    return posts
}

const avatar = (page: Page) =>
    page.getByRole('img', { name: '내 프로필 사진', exact: true })

test('가입 때 받은 카카오 사진이 온보딩 첫 화면에 보이고, 안 바꾸면 사진 주소를 보내지 않는다', async ({
    page
}) => {
    const posts = await setup(page, KAKAO)
    await page.goto('/onboarding')
    await expect(avatar(page)).toBeVisible()
    await expect(avatar(page)).toHaveAttribute('src', KAKAO)
    await page.screenshot({ path: 'test-results/onboarding-kakao-photo.png' })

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
    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible({
        timeout: 10_000
    })
    expect(posts).toHaveLength(1)
    expect(posts[0].profileImageUrl).toBeUndefined()
})

test('카카오 사진이 없으면 앱 공통 기본 아바타를 보여 준다', async ({
    page
}) => {
    await setup(page, null)
    await page.goto('/onboarding')
    await expect(page.getByLabel('이름 (6자 이내)')).toBeVisible()
    await expect(avatar(page)).toHaveCount(0)
    await expect(
        page.getByRole('img', { name: '내 프로필 사진 없음' })
    ).toBeVisible()
})
