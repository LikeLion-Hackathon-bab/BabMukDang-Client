// 두 기기에서 내 정보를 고칠 때(E2E-03-E02). 예전에는 나중에 저장한 쪽이 앞 저장을 안내 없이 덮었다.
// 이제 화면이 읽은 버전을 같이 보내고, 서버가 409로 거절하면 안내를 띄우고 최신 값으로 칸을 다시 채운다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

type Saved = {
    userName: string
    bio: string
    version: number
    revision: number
}

test('다른 기기가 먼저 저장했으면 덮어쓰지 않고 최신 값을 다시 보여 준다', async ({
    page
}) => {
    // 서버 상태: 처음엔 기기 2가 보는 값
    const server: Saved = {
        userName: '김민준',
        bio: '점심은 든든하게',
        version: 3,
        revision: 5
    }
    const patches: Record<string, unknown>[] = []
    const prefs: Record<string, unknown>[] = []
    await signIn(page.context())
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (path === '/api/v1/members/me/profile/detail' && method === 'GET')
            return json(
                route,
                ok({
                    memberId: 1,
                    userName: server.userName,
                    profileImageUrl: null,
                    bio: server.bio,
                    meetingCount: 0,
                    likes: [],
                    dislikes: [],
                    allergies: [],
                    customAllergyLabels: [],
                    allergiesHidden: false,
                    version: server.version,
                    preferenceRevision: server.revision
                })
            )
        if (path === '/api/v1/members/me/profile' && method === 'PATCH') {
            const body = route.request().postDataJSON()
            patches.push(body)
            if (body.version !== server.version)
                return json(
                    route,
                    {
                        code: 'PROFILE_VERSION_CONFLICT',
                        message: '다른 기기에서 내 정보가 먼저 바뀌었습니다.'
                    },
                    409
                )
            server.userName = body.userName
            server.bio = body.bio
            server.version += 1
            return json(route, ok(null))
        }
        if (path === '/api/v1/preferences/onboarding' && method === 'POST') {
            const body = route.request().postDataJSON()
            prefs.push(body)
            server.revision += 1
            return json(route, ok(null))
        }
    })

    await page.goto('/profile-edit')
    await expect(page.getByLabel('소개글')).toHaveValue('점심은 든든하게')

    // 그사이 기기 1이 소개를 바꿔 저장했다
    server.bio = '기기 1이 바꾼 소개'
    server.version = 4

    await page.getByLabel('이름').fill('민준2')
    await page.getByRole('button', { name: '저장' }).click()

    await expect(
        page.getByText(/다른 기기에서 내 정보가 먼저 바뀌었어요/)
    ).toBeVisible()
    // 화면을 떠나지 않고 최신 값으로 다시 채운다
    await expect(page).toHaveURL(/\/profile-edit$/)
    await expect(page.getByLabel('소개글')).toHaveValue('기기 1이 바꾼 소개')
    await expect(page.getByLabel('이름')).toHaveValue('김민준')
    expect(patches).toHaveLength(1)
    expect(patches[0]).toMatchObject({ version: 3, preferenceRevision: 5 })
    // 거절됐으니 취향 저장은 보내지 않았다
    expect(prefs).toHaveLength(0)

    // 최신 값을 보고 다시 저장하면 새 버전으로 통과한다
    await page.getByLabel('이름').fill('민준2')
    await page.getByRole('button', { name: '저장' }).click()
    await page.waitForURL(url => url.pathname === '/profile')
    expect(patches[1]).toMatchObject({
        userName: '민준2',
        bio: '기기 1이 바꾼 소개',
        version: 4,
        preferenceRevision: 5
    })
    // 취향은 한 번만, 읽은 취향 버전과 함께 보낸다(예전처럼 비우고 다시 넣지 않는다)
    expect(prefs).toHaveLength(1)
    expect(prefs[0]).toMatchObject({ expectedRevision: 5 })
    expect(server.bio).toBe('기기 1이 바꾼 소개')
})

test('버전을 주지 않는 옛 서버에서도 지금처럼 저장된다', async ({ page }) => {
    const patches: Record<string, unknown>[] = []
    const prefs: Record<string, unknown>[] = []
    await signIn(page.context())
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (path === '/api/v1/members/me/profile' && method === 'PATCH') {
            patches.push(route.request().postDataJSON())
            return json(route, ok(null))
        }
        if (path === '/api/v1/preferences/onboarding' && method === 'POST') {
            prefs.push(route.request().postDataJSON())
            return json(route, ok(null))
        }
    })
    await page.goto('/profile-edit')
    await page.getByLabel('소개글').fill('옛 서버')
    await page.getByRole('button', { name: '저장' }).click()
    await page.waitForURL(url => url.pathname === '/profile')
    expect(patches).toHaveLength(1)
    expect(patches[0]).not.toHaveProperty('version')
    expect(prefs).toHaveLength(1)
    expect(prefs[0]).not.toHaveProperty('expectedRevision')
})

test('다시 받는 중에 들어가 캐시 값이 먼저 보여도, 새로 받은 값으로 채우고 그 버전으로 저장한다', async ({
    page
}) => {
    const server = { bio: '예전 소개', version: 0, revision: 0 }
    const patches: Record<string, unknown>[] = []
    let detailCalls = 0
    await signIn(page.context())
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (path === '/api/v1/members/me/profile/detail' && method === 'GET') {
            detailCalls += 1
            // 수정 화면에 들어간 뒤의 다시 받기는 조금 늦게 온다
            if (detailCalls > 1) await new Promise(r => setTimeout(r, 400))
            return json(
                route,
                ok({
                    memberId: 1,
                    userName: '김민준',
                    profileImageUrl: null,
                    bio: server.bio,
                    meetingCount: 0,
                    likes: [],
                    dislikes: [],
                    allergies: [],
                    customAllergyLabels: [],
                    version: server.version,
                    preferenceRevision: server.revision
                })
            )
        }
        if (path === '/api/v1/members/me/profile' && method === 'PATCH') {
            patches.push(route.request().postDataJSON())
            return json(route, ok(null))
        }
        if (path === '/api/v1/preferences/onboarding' && method === 'POST')
            return json(route, ok(null))
    })
    // 한 번 들어갔다 나와 캐시에 예전 값(버전 0)을 남긴다. 새로고침 없이 화면만 옮긴다.
    const go = (to: string) =>
        page.evaluate(path => {
            history.pushState({}, '', path)
            dispatchEvent(new PopStateEvent('popstate'))
        }, to)
    await page.goto('/profile-edit')
    await expect(page.getByLabel('소개글')).toHaveValue('예전 소개')
    await go('/noti')
    await expect(page.getByLabel('소개글')).toHaveCount(0)
    // 그사이 다른 기기가 저장했다
    server.bio = '다른 기기 소개'
    server.version = 1
    await go('/profile-edit')
    await expect(page.getByLabel('소개글')).toHaveValue('다른 기기 소개')
    await page.getByLabel('이름').fill('민준2')
    await page.getByRole('button', { name: '저장' }).click()
    await page.waitForURL(url => url.pathname === '/profile')
    expect(patches[0]).toMatchObject({ bio: '다른 기기 소개', version: 1 })
})

test('이름은 저장되고 취향만 실패한 뒤 다시 누르면 내 저장끼리 충돌하지 않는다', async ({
    page
}) => {
    const server = { userName: '김민준', version: 2, revision: 7 }
    const patches: Record<string, unknown>[] = []
    let prefCalls = 0
    await signIn(page.context())
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (path === '/api/v1/members/me/profile/detail' && method === 'GET')
            return json(
                route,
                ok({
                    memberId: 1,
                    userName: server.userName,
                    profileImageUrl: null,
                    bio: null,
                    meetingCount: 0,
                    likes: [],
                    dislikes: [],
                    allergies: [],
                    customAllergyLabels: [],
                    version: server.version,
                    preferenceRevision: server.revision
                })
            )
        if (path === '/api/v1/members/me/profile' && method === 'PATCH') {
            const body = route.request().postDataJSON()
            patches.push(body)
            if (body.version !== server.version)
                return json(
                    route,
                    { code: 'PROFILE_VERSION_CONFLICT', message: '충돌' },
                    409
                )
            if (body.userName !== server.userName) server.version += 1
            server.userName = body.userName
            return json(route, ok(null))
        }
        if (path === '/api/v1/preferences/onboarding' && method === 'POST') {
            prefCalls += 1
            if (prefCalls === 1)
                return json(route, { code: 'ERROR', message: '잠깐 실패' }, 500)
            return json(route, ok(null))
        }
    })
    await page.goto('/profile-edit')
    await expect(page.getByLabel('이름')).toHaveValue('김민준')
    await page.getByLabel('이름').fill('민준2')
    await page
        .getByRole('group', { name: '알레르기' })
        .getByRole('button', { name: '견과류', exact: true })
        .click()
    await page.getByRole('button', { name: '저장' }).click()
    await expect(page.getByText(/저장하지 못했어요/)).toBeVisible()
    // 다시 누르면 통과하고, 고친 취향이 그대로 간다
    await page.getByRole('button', { name: '저장' }).click()
    await page.waitForURL(url => url.pathname === '/profile')
    expect(patches).toHaveLength(2)
    expect(patches[1]).toMatchObject({ userName: '민준2', version: 3 })
    expect(prefCalls).toBe(2)
})
