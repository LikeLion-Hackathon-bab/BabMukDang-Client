// 느린 망에서 처음 가입할 때 알레르기 화면 '다음'을 두 번 누르면, 가입은 저장됐는데
// 온보딩 첫 화면(/onboarding)으로 되돌아갔다. 완료 화면 조각을 받는 동안 알레르기 화면이
// 남아 있었고, 저장 성공 뒤 비워진 입력을 보고 "앞 단계 입력이 사라졌다"로 처리했기 때문이다.
import { expect, test, type Page } from '@playwright/test'
import { mockBackend } from './support'

const FINISH_CHUNK = /\/src\/pages\/register\/FinishRegisterPage\.tsx/

/** 가입 전 계정으로 로그인한 상태(이름 없음) */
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

/** 화면에 보이는 버튼 자리를 손가락처럼 누른다(막힌 버튼도 누를 수 있게 좌표로) */
async function tap(page: Page, name: string) {
    const box = await page.getByRole('button', { name }).boundingBox()
    if (!box) throw new Error(`${name} 버튼이 안 보인다`)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
}

async function fillUntilAllergy(page: Page) {
    await page.goto('/onboarding')
    await page.getByLabel('이름 (6자 이내)').fill('새친구')
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/prefer-menu')
    // 페이지 조각을 받는 동안 앞 화면이 남아 있으니 제목으로 화면이 바뀐 것을 확인한다
    await expect(
        page.getByRole('heading', { name: /좋아하는 메뉴와 테마/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/allergic-menu')
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()
}

async function setup(page: Page, opts: { saveDelayMs: number }) {
    const posts: unknown[] = []
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/onboarding') {
            posts.push(route.request().postDataJSON())
            await new Promise(r => setTimeout(r, opts.saveDelayMs))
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
    // 완료 화면 조각을 3초 늦춘다. 서비스워커가 아직 조각을 캐시하지 않은 첫 가입과 같다.
    let slow = false
    await page.context().route(FINISH_CHUNK, async route => {
        if (slow) await new Promise(r => setTimeout(r, 3000))
        await route.continue()
    })
    await newMember(page)
    await fillUntilAllergy(page)
    slow = true
    return posts
}

const paths = (page: Page) => {
    const seen: string[] = []
    page.on('framenavigated', f => {
        if (f === page.mainFrame()) seen.push(new URL(f.url()).pathname)
    })
    return seen
}

test('저장이 끝난 뒤 완료 화면을 기다리는 동안 다시 눌러도 처음으로 돌아가지 않는다', async ({
    page
}) => {
    const seen = paths(page)
    const posts = await setup(page, { saveDelayMs: 0 })

    await tap(page, '다음')
    await page.waitForURL(url => url.pathname === '/finish-register')
    // 주소는 바뀌었지만 완료 화면 조각을 받는 중이라 알레르기 화면이 남아 있다
    await expect(
        page.getByText('알레르기나 못 먹는 음식이 있다면')
    ).toBeVisible()
    await tap(page, '다음')

    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible({
        timeout: 10_000
    })
    await page.waitForTimeout(500)
    expect(new URL(page.url()).pathname).toBe('/finish-register')
    expect(seen.slice(seen.lastIndexOf('/allergic-menu'))).toEqual([
        '/allergic-menu',
        '/finish-register'
    ])
    expect(posts).toHaveLength(1)
})

test('저장 중에 두 번 눌러도 저장 요청은 한 번만 간다', async ({ page }) => {
    const seen = paths(page)
    const posts = await setup(page, { saveDelayMs: 1500 })

    await tap(page, '다음')
    await tap(page, '다음')
    await expect(page.getByRole('button', { name: '다음' })).toBeDisabled()
    await expect(page.getByRole('button', { name: '다음' })).toHaveAttribute(
        'aria-busy',
        'true'
    )
    await page.waitForTimeout(400)
    await tap(page, '다음')

    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible({
        timeout: 10_000
    })
    expect(new URL(page.url()).pathname).toBe('/finish-register')
    expect(seen.slice(seen.lastIndexOf('/allergic-menu'))).toEqual([
        '/allergic-menu',
        '/finish-register'
    ])
    expect(posts).toHaveLength(1)
    expect(posts[0]).toMatchObject({ userName: '새친구' })
})

test('저장이 실패하면 버튼이 다시 열려 한 번 더 보낼 수 있다', async ({
    page
}) => {
    let calls = 0
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/onboarding') {
            calls += 1
            const origin = route.request().headers().origin || '*'
            await route.fulfill({
                status: calls === 1 ? 500 : 204,
                contentType: 'application/json',
                headers: {
                    'access-control-allow-origin': origin,
                    'access-control-allow-credentials': 'true'
                },
                body: calls === 1 ? '{"code":500,"message":"x"}' : ''
            })
            return true
        }
    })
    await newMember(page)
    await fillUntilAllergy(page)

    await tap(page, '다음')
    await expect.poll(() => calls).toBe(1)
    await expect(page.getByRole('button', { name: '다음' })).toBeEnabled()
    await page.getByRole('button', { name: '다음' }).click()
    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible()
    expect(calls).toBe(2)
})

test('가입을 마친 뒤 뒤로 와서 다음을 누르면 처음이 아니라 완료 화면으로 간다', async ({
    page
}) => {
    await setup(page, { saveDelayMs: 0 })
    await tap(page, '다음')
    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible({
        timeout: 10_000
    })
    // 완료 화면은 replace 로 열려서 뒤로 가면 선호 화면이 나온다. 입력값은 비어 있다.
    await page.goBack()
    await page.waitForURL(url => url.pathname === '/prefer-menu')
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/allergic-menu')
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/finish-register')
    await expect(page.getByText('맛있는 시간 보내세요!')).toBeVisible()
})

test('가입 전 계정에 이름이 있어도, 새로고침으로 입력이 사라졌으면 처음 화면으로 간다', async ({
    page
}) => {
    await mockBackend(page.context())
    // 서버가 가입 전 계정에도 이름(예: 카카오 별명)을 준 경우
    await page.context().addInitScript(() => {
        localStorage.setItem(
            'auth-storage',
            JSON.stringify({
                state: {
                    accessToken: 'token-9',
                    userId: '9',
                    username: '카카오별명',
                    profile: {
                        profileImageUrl: null,
                        userName: '카카오별명',
                        bio: null,
                        meetingCount: 0
                    }
                },
                version: 1
            })
        )
    })
    await page.goto('/allergic-menu')
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/onboarding')
})
