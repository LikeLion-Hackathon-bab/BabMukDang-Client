// C-MB8: 가상 키보드가 올라오면 아래 시트의 보내기 버튼이 키보드 뒤로 갔다.
// iOS Safari·Android Chrome 기본값은 레이아웃 높이는 그대로 두고 visualViewport 만 줄인다.
// 그 동작을 흉내 내(visualViewport 높이 852-336, 브라우저가 화면을 민 만큼 offsetTop) 입력칸과 버튼이
// 보이는 영역 안에 있고 다른 것에 가리지 않는지 본다. 실기기 키보드를 대신하지는 못한다.
import { expect, test, type Page } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const KB = 336

// 진짜 visualViewport 앞에 대리 객체를 둔다. window.__kb(pan) 을 부르면 키보드가 열린 것처럼 답한다.
const fakeKeyboard = (page: Page) =>
    page.addInitScript(KB => {
        const real = window.visualViewport
        if (!real) return
        const fake = new EventTarget()
        const st = { kb: false, pan: 0 }
        for (const k of ['width', 'offsetLeft', 'pageLeft', 'scale'] as const)
            Object.defineProperty(fake, k, { get: () => real[k] })
        Object.defineProperty(fake, 'height', {
            get: () => (st.kb ? window.innerHeight - KB : real.height)
        })
        Object.defineProperty(fake, 'offsetTop', {
            get: () => (st.kb ? st.pan : real.offsetTop)
        })
        Object.defineProperty(window, 'visualViewport', {
            configurable: true,
            get: () => fake
        })
        ;(window as unknown as { __kb: (pan: number) => void }).__kb = pan => {
            st.kb = true
            st.pan = pan
            fake.dispatchEvent(new Event('resize'))
            fake.dispatchEvent(new Event('scroll'))
        }
    }, KB)

// 키보드를 연다. 브라우저처럼 초점 입력이 키보드 위로 오도록 화면을 민 값(pan)도 준다.
async function openKeyboard(page: Page, input: string) {
    const box = await page.locator(input).boundingBox()
    const vh = page.viewportSize()!.height
    const pan = Math.max(0, Math.min(KB, box!.y + box!.height + 8 - (vh - KB)))
    await page.evaluate(
        pan => (window as unknown as { __kb: (p: number) => void }).__kb(pan),
        pan
    )
    return { top: pan, bottom: pan + vh - KB }
}

// 요소가 보이는 영역 안에 있고, 가운데를 눌렀을 때 그 요소가 맞는지
async function expectShown(
    page: Page,
    selector: string,
    area: { top: number; bottom: number }
) {
    await expect
        .poll(async () => {
            const b = await page.locator(selector).boundingBox()
            return b
                ? b.y >= area.top - 1 && b.y + b.height <= area.bottom + 1
                : false
        })
        .toBe(true)
    const hit = await page.locator(selector).evaluate(el => {
        const r = el.getBoundingClientRect()
        const at = document.elementFromPoint(
            r.left + r.width / 2,
            r.top + r.height / 2
        )
        return at === el || el.contains(at)
    })
    expect(hit).toBe(true)
}

test('시연 로그인 시트: 키보드가 올라와도 시작하기 버튼이 키보드 위에 보인다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await fakeKeyboard(page)
    await page.goto('/login')
    await page.getByRole('button', { name: '시연 계정으로 시작' }).click()
    const dialog = page.getByRole('dialog', { name: '시연 계정으로 시작' })
    await dialog.getByLabel('시연 코드').fill('demo')
    const area = await openKeyboard(page, '[role=dialog] input[type=password]')
    await expectShown(page, '[role=dialog] input[type=password]', area)
    await expectShown(page, '[role=dialog] button[type=submit]', area)
})

test('신고 시트: 키보드가 올라와도 신고 내용 칸과 신고하기 버튼이 함께 보인다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/members/2/profile/detail')
            return json(
                route,
                ok({
                    memberId: 2,
                    userName: '최서연',
                    profileImageUrl: null,
                    bio: null,
                    likes: [],
                    dislikes: [],
                    allergies: []
                })
            )
        if (path === '/api/v1/articles/by-author/2')
            return json(route, ok({ content: [], totalElements: 0 }))
    })
    await signIn(context)
    await fakeKeyboard(page)
    await page.goto('/friend-profile?memberId=2')
    await page.getByRole('button', { name: '최서연님 더보기' }).click()
    await page.getByRole('menuitem', { name: '신고하기' }).click()
    const textarea = '[role=dialog] textarea'
    await page.locator(textarea).click()
    const area = await openKeyboard(page, textarea)
    await expectShown(page, textarea, area)
    await expectShown(page, '[role=dialog] button[type=submit]', area)
})
