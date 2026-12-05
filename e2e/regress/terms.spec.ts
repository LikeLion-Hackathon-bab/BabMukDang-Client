// E2E-01 필수 약관 동의(TimeToEat#326): 미동의 회원은 약관 화면이 먼저, 필수만 골라도 가입, 알레르기는 별도 동의.
import { expect, test } from '@playwright/test'
import { agreementStatus, json, mockBackend, ok, signIn } from './support'

test('필수 약관 미동의 회원은 약관 화면으로 가고, 필수만 동의해도 다음 단계로 간다', async ({
    context,
    page
}) => {
    let agreed: string[] = []
    let posted: { type: string; agreed: boolean }[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus(agreed)))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            posted = route.request().postDataJSON().agreements
            agreed = posted.filter(a => a.agreed).map(a => a.type)
            return json(route, ok(agreementStatus(agreed)))
        }
        if (method === 'GET' && path === '/api/v1/preferences/me/meta')
            return json(route, {
                onboardedAt: null,
                lastUpdatedAt: null,
                revision: 0
            })
    })
    await signIn(context, 'token-1')
    await page.goto('/profile')
    await page.waitForURL(url => url.pathname === '/onboarding/terms')
    await expect(page.getByText('약관에 동의해 주세요.')).toBeVisible()

    // 필수를 다 고르기 전에는 넘어가지 않는다
    const next = page.getByRole('button', { name: '동의하고 시작하기' })
    await expect(next).toHaveAttribute('aria-disabled', 'true')
    // aria-disabled 버튼은 초점·누름을 받는다(안내를 띄운다). Playwright 는 비활성으로 보니 이벤트로 누른다.
    await next.dispatchEvent('click')
    await expect(
        page.getByText('필수 항목에 모두 동의해 주세요.')
    ).toBeVisible()
    expect(posted).toEqual([])

    // 약관 보기
    await page.getByRole('button', { name: '서비스 이용약관 보기' }).click()
    await expect(
        page.getByRole('dialog', { name: '서비스 이용약관' })
    ).toBeVisible()
    await page.getByRole('button', { name: '동의하기' }).click()
    await expect(
        page.getByRole('checkbox', { name: /서비스 이용약관/ })
    ).toBeChecked()

    await page.getByRole('checkbox', { name: /만 14세 이상/ }).check()
    await page.getByRole('checkbox', { name: /개인정보 수집·이용/ }).check()
    await next.click()
    await page.waitForURL(url => url.pathname === '/onboarding')
    await expect(page.getByText('프로필을 만들어 주세요!')).toBeVisible()
    expect(Object.fromEntries(posted.map(p => [p.type, p.agreed]))).toEqual({
        AGE_14: true,
        SERVICE: true,
        PRIVACY: true,
        ALLERGY: false,
        MARKETING: false
    })
})

test('모두 동의하면 광고성 정보 수신 결과를 날짜와 함께 알린다', async ({
    context,
    page
}) => {
    let agreed: string[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus(agreed)))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            agreed = route
                .request()
                .postDataJSON()
                .agreements.filter((a: { agreed: boolean }) => a.agreed)
                .map((a: { type: string }) => a.type)
            return json(route, ok(agreementStatus(agreed)))
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/')
    await page.waitForURL(url => url.pathname === '/onboarding/terms')
    await page.getByRole('checkbox', { name: '모두 동의해요' }).check()
    await page.getByRole('button', { name: '동의하고 시작하기' }).click()
    await expect(
        page.getByText('2026년 11월 29일 광고성 정보 수신에 동의했어요.')
    ).toBeVisible()
    // 이미 가입한 회원은 원래 가려던 화면(/)으로 돌아간다
    await page.waitForURL(url => url.pathname === '/')
})

test('가입 때 광고성 정보 수신을 고르지 않으면 철회가 아니라 동의하지 않았다고 알린다(A-01)', async ({
    context,
    page
}) => {
    let agreed: string[] = []
    let recorded = false
    // 서버는 동의하지 않은 항목도 기록하고 그 시각을 changedAt 으로 준다
    const status = () => {
        const s = agreementStatus(agreed)
        if (recorded)
            s.items = s.items.map(i => ({
                ...i,
                changedAt: i.changedAt ?? '2026-12-05T10:00:00'
            }))
        return s
    }
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(status()))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            agreed = route
                .request()
                .postDataJSON()
                .agreements.filter((a: { agreed: boolean }) => a.agreed)
                .map((a: { type: string }) => a.type)
            recorded = true
            return json(route, ok(status()))
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/')
    await page.waitForURL(url => url.pathname === '/onboarding/terms')
    for (const name of [
        /만 14세 이상/,
        /서비스 이용약관/,
        /개인정보 수집·이용/
    ])
        await page.getByRole('checkbox', { name }).check()
    await page.getByRole('button', { name: '동의하고 시작하기' }).click()
    await expect(
        page.getByText('2026년 12월 5일 광고성 정보 수신에 동의하지 않았어요.')
    ).toBeVisible()
    await expect(page.getByText(/철회/)).toHaveCount(0)

    // 약관·동의 화면의 상태 줄도 철회라고 쓰지 않는다
    await page.goto('/terms')
    await expect(
        page.getByText('동의하지 않음 (2026년 12월 5일 기준)').first()
    ).toBeVisible()
    await expect(page.getByText(/\d+일 철회/)).toHaveCount(0)
})

test('로그인 전에도 약관 본문을 볼 수 있다', async ({ context, page }) => {
    await mockBackend(context)
    await page.goto('/login')
    await page.getByRole('link', { name: '개인정보 처리방침' }).click()
    await page.waitForURL(url => url.pathname === '/terms/PRIVACY_POLICY')
    await expect(page.getByText('개인정보 처리방침 본문')).toBeVisible()
    await page.waitForTimeout(1000)
    expect(new URL(page.url()).pathname).toBe('/terms/PRIVACY_POLICY')
})

test('알레르기 동의가 없으면 알레르기를 고를 때 동의를 받는다', async ({
    context,
    page
}) => {
    let agreed = ['AGE_14', 'SERVICE', 'PRIVACY']
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus(agreed)))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            agreed = [...agreed, 'ALLERGY']
            return json(route, ok(agreementStatus(agreed)))
        }
        if (method === 'GET' && path === '/api/v1/preferences/me/meta')
            return json(route, {
                onboardedAt: null,
                lastUpdatedAt: null,
                revision: 0
            })
    })
    await signIn(context, 'token-1')
    await page.goto('/onboarding')
    await page.getByRole('textbox', { name: /이름/ }).fill('민준')
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/prefer-menu')
    await page.getByRole('button', { name: '다음' }).click()
    await page.waitForURL(url => url.pathname === '/allergic-menu')

    const egg = page.getByRole('button', { name: /계란/ })
    await egg.click()
    const dialog = page.getByRole('dialog', {
        name: '알레르기 정보 수집·이용 동의'
    })
    await expect(dialog).toBeVisible()
    // 닫으면 고르지 않는다
    await dialog.getByRole('button', { name: '닫기' }).click()
    await expect(
        page.getByText('동의하지 않으면 알레르기는 저장하지 않아요.')
    ).toBeVisible()
    await expect(egg).toHaveAttribute('aria-pressed', 'false')

    await egg.click()
    await page
        .getByRole('button', { name: '동의하고 알레르기 입력하기' })
        .click()
    await expect(egg).toHaveAttribute('aria-pressed', 'true')
})

test('로그아웃 상태로 약관 주소를 바로 열어도 본문을 본다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await page.goto('/terms/SERVICE')
    await expect(page.getByText('서비스 이용약관 본문')).toBeVisible()
    await page.waitForTimeout(1500)
    expect(new URL(page.url()).pathname).toBe('/terms/SERVICE')
})

test('약관이 그사이 바뀌면(409) 체크를 풀고 다시 고르게 한다', async ({
    context,
    page
}) => {
    let posts = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus([])))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            posts++
            return json(
                route,
                { code: 'TERMS_VERSION_MISMATCH', message: '바뀜' },
                409
            )
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/onboarding/terms')
    const all = page.getByRole('checkbox', { name: '모두 동의해요' })
    await all.check()
    await page.getByRole('button', { name: '동의하고 시작하기' }).click()
    await expect(
        page.getByText('약관이 바뀌었어요. 다시 확인해 주세요.')
    ).toBeVisible()
    await expect(all).not.toBeChecked()
    await expect(
        page.getByRole('checkbox', { name: /서비스 이용약관/ })
    ).not.toBeChecked()
    expect(posts).toBe(1)
})

test('약관 본문을 못 받으면 알레르기를 고르지 않고 안내한다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(
                route,
                ok(agreementStatus(['AGE_14', 'SERVICE', 'PRIVACY']))
            )
        if (path === '/api/v1/terms')
            return json(route, { code: 'ERR', message: '오류' }, 500)
        // 가입 중인 회원(가입을 마친 회원은 알레르기 화면에서 홈으로 돌아간다)
        if (method === 'GET' && path === '/api/v1/preferences/me/meta')
            return json(route, {
                onboardedAt: null,
                lastUpdatedAt: null,
                revision: 0
            })
    })
    await signIn(context, 'token-1')
    await page.goto('/allergic-menu')
    const egg = page.getByRole('button', { name: /계란/ })
    await egg.click()
    await expect(
        page.getByText('약관을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.')
    ).toBeVisible()
    await expect(egg).toHaveAttribute('aria-pressed', 'false')
})

test('알레르기 동의를 끌 때 한 번 더 묻는다', async ({ context, page }) => {
    let posted = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus(true)))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            posted++
            return json(
                route,
                ok(
                    agreementStatus([
                        'AGE_14',
                        'SERVICE',
                        'PRIVACY',
                        'MARKETING'
                    ])
                )
            )
        }
    })
    await signIn(context, 'token-1')
    await page.goto('/terms')
    const sw = page.getByRole('switch', {
        name: '알레르기 정보 수집·이용 동의'
    })
    await sw.click()
    await expect(
        page.getByText('철회하면 저장된 알레르기 정보가 지워져요.')
    ).toBeVisible()
    expect(posted).toBe(0)
    await expect(page.getByRole('button', { name: '철회하기' })).toBeFocused()
    await page.getByRole('button', { name: '철회하기' }).click()
    await expect(
        page.getByText('동의를 철회했어요. 저장된 알레르기 정보를 지웠어요.')
    ).toBeVisible()
    expect(posted).toBe(1)
})

test('약관을 받기 전이나 못 받았을 때는 동의 요청을 보내지 않는다', async ({
    context,
    page
}) => {
    let posted = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(route, ok(agreementStatus([])))
        if (path === '/api/v1/members/me/agreements' && method === 'POST') {
            posted++
            return json(route, ok(agreementStatus([])))
        }
        if (path === '/api/v1/terms')
            return json(route, { code: 'ERR', message: '오류' }, 500)
    })
    await signIn(context, 'token-1')
    await page.goto('/onboarding/terms')
    await expect(page.getByText('약관을 불러오지 못했어요.')).toBeVisible()
    const next = page.getByRole('button', { name: '동의하고 시작하기' })
    await expect(next).toHaveAttribute('aria-disabled', 'true')
    await next.dispatchEvent('click')
    await expect(
        page.getByText('약관을 불러오지 못했어요. 다시 시도해 주세요.')
    ).toBeVisible()
    expect(posted).toBe(0)
})

test('내 정보 수정에서 알레르기 칩을 고를 때 동의를 받는다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/me/agreements' && method === 'GET')
            return json(
                route,
                ok(agreementStatus(['AGE_14', 'SERVICE', 'PRIVACY']))
            )
    })
    await signIn(context, 'token-1')
    await page.goto('/profile-edit')
    const allergyGroup = page.getByRole('group', { name: '알레르기' })
    const egg = allergyGroup.getByRole('button', { name: /계란/ })
    await egg.click()
    const sheet = page.getByRole('dialog', {
        name: '알레르기 정보 수집·이용 동의'
    })
    await expect(sheet).toBeVisible()
    await sheet.getByRole('button', { name: '닫기' }).click()
    await expect(
        page.getByText('동의하지 않으면 알레르기는 저장하지 않아요.')
    ).toBeVisible()
    await expect(egg).toHaveAttribute('aria-pressed', 'false')
})
