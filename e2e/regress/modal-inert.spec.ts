// C-AX10: 시트(SheetDialog)와 모달(BaseModal)이 열린 동안 바깥은 inert 다.
// 화면 읽기 프로그램이 바깥 글을 훑지 않고, 바깥을 누를 수 없다. 닫으면 풀리고 초점은 여는 버튼으로 돌아온다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const inert = (page: import('@playwright/test').Page, selector: string) =>
    page.locator(selector).evaluate(el => el.closest('[inert]') !== null)

test('시연 로그인 시트: 열린 동안 #root 는 inert, 바탕을 누르면 닫히고 풀린다', async ({
    page
}) => {
    await mockBackend(page.context())
    await page.goto('/login')
    const opener = page.getByRole('button', { name: '시연 계정으로 시작' })
    await opener.click()
    const dialog = page.getByRole('dialog', { name: '시연 계정으로 시작' })
    await expect(dialog).toBeVisible()
    expect(await inert(page, '#root')).toBe(true)
    expect(await dialog.evaluate(el => el.closest('[inert]') === null)).toBe(
        true
    )
    // 바깥 약관 링크도 막힌 쪽에 있다
    expect(
        await page
            .locator('a[href="/terms/SERVICE"]')
            .evaluate(el => el.closest('[inert]') !== null)
    ).toBe(true)

    // 어두운 바탕(닫기 버튼)은 막지 않는다
    await page.mouse.click(195, 40)
    await expect(dialog).toHaveCount(0)
    expect(await inert(page, '#root')).toBe(false)
    await expect(opener).toBeFocused()
})

test('쿠폰 모달(BaseModal popover): 바깥 탭바는 inert, Esc 로 닫으면 풀리고 여는 버튼으로', async ({
    page
}) => {
    await mockBackend(page.context(), async (route, { path }) => {
        if (path === '/api/v1/coupons/me')
            return json(
                route,
                ok([
                    {
                        couponId: 1,
                        title: '김밥 1줄',
                        shopName: '공릉 분식',
                        type: 'SERVICE',
                        condition: '',
                        expiresAt: '2099-12-31',
                        used: false,
                        thumbnailUrl: ''
                    }
                ])
            )
    })
    await signIn(page.context())
    await page.goto('/coupon')
    const opener = page.getByRole('button', { name: /사용하기/ })
    await opener.click()
    const modal = page.locator('#coupon-notify-modal-1')
    await expect(modal).toBeVisible()
    expect(await modal.evaluate(el => el.closest('[inert]') === null)).toBe(
        true
    )
    expect(await inert(page, 'nav')).toBe(true)

    await page.keyboard.press('Escape')
    await expect(modal).toBeHidden()
    expect(await inert(page, 'nav')).toBe(false)
    await expect(opener).toBeFocused()

    // 바깥(바탕)을 눌러 닫는 것도 그대로 된다
    await opener.click()
    await expect(modal).toBeVisible()
    await page.mouse.click(195, 40)
    await expect(modal).toBeHidden()
    expect(await inert(page, 'nav')).toBe(false)
})
