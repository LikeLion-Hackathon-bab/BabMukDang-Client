// 가입 알레르기 화면에서 고른 항목이 앞 화면(선호)에 다녀오면 모두 풀렸다.
// 고른 값을 저장(다음)할 때만 초안에 남겼기 때문이다.
import { expect, test, type Page } from '@playwright/test'
import { mockBackend } from './support'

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

test('알레르기 화면에서 고른 항목은 앞 화면에 다녀와도 남는다', async ({
    page
}) => {
    await mockBackend(page.context())
    await newMember(page)
    await page.goto('/onboarding')
    await page.getByLabel('이름 (6자 이내)').fill('새친구')
    await page.getByRole('button', { name: '다음' }).click()
    await expect(
        page.getByRole('heading', { name: /좋아하는 메뉴와 테마/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()

    await page.getByRole('button', { name: '견과류', exact: true }).click()
    await page.getByPlaceholder('직접 입력하기').fill('복숭아')
    await page.getByPlaceholder('직접 입력하기').press('Enter')

    await page.goBack()
    await expect(
        page.getByRole('heading', { name: /좋아하는 메뉴와 테마/ })
    ).toBeVisible()
    await page.getByRole('button', { name: '다음' }).click()
    await expect(
        page.getByRole('heading', { name: /알레르기나 못 먹는 음식/ })
    ).toBeVisible()

    await expect(
        page.getByRole('button', { name: '견과류', exact: true })
    ).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByText('복숭아')).toBeVisible()
})
