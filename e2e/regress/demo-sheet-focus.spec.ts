// C-AX5: 시연 로그인 시트에서 Tab 을 누르면 입력 다음에 시트 밖(뒤 로그인 화면)으로 초점이 나갔다.
// 시트를 공통 SheetDialog 로 옮겨 초점이 시트 안에서만 돌고, Esc 로 닫으면 여는 버튼으로 돌아오는지 본다.
import { expect, test, type Page } from '@playwright/test'
import { mockBackend } from './support'

const OPEN = '시연 계정으로 시작'

// 지금 초점이 시트 안인지와 무엇인지(입력·라디오는 이름, 버튼은 글자)
const focused = (page: Page) =>
    page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null
        const dialog = document.querySelector('[role=dialog]')
        if (!el || !dialog) return { inside: false, name: '' }
        const name =
            el instanceof HTMLInputElement
                ? `${el.type}:${el.closest('label')?.textContent?.trim() ?? ''}`
                : (el.textContent ?? '').trim()
        return { inside: dialog.contains(el), name }
    })

test.beforeEach(async ({ context, page }) => {
    await mockBackend(context)
    await page.goto('/login')
    // 키보드로 여는 경우: 버튼에 초점을 두고 Enter
    await page.getByRole('button', { name: OPEN }).focus()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog', { name: OPEN })).toBeVisible()
})

test('열리면 시연 코드 입력에 초점이 있고, Tab·Shift+Tab 이 시트 밖으로 나가지 않는다', async ({
    page
}) => {
    expect(await focused(page)).toEqual({
        inside: true,
        name: 'password:시연 코드'
    })
    // 코드를 넣기 전(시작하기 꺼짐): 입력 → 계정 → 취소 → 입력 …
    const names: string[] = []
    for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Tab')
        const f = await focused(page)
        expect(f.inside).toBe(true)
        names.push(f.name)
    }
    expect(names.slice(0, 3)).toEqual([
        'radio:김민준',
        '취소',
        'password:시연 코드'
    ])

    // 코드를 넣으면 시작하기도 순서에 들어온다
    await page.keyboard.type('demo')
    for (let i = 0; i < 8; i++) {
        await page.keyboard.press('Shift+Tab')
        expect((await focused(page)).inside).toBe(true)
    }
    await page.getByLabel('시연 코드').focus()
    const forward: string[] = []
    for (let i = 0; i < 4; i++) {
        await page.keyboard.press('Tab')
        forward.push((await focused(page)).name)
    }
    expect(forward).toEqual([
        'radio:김민준',
        '취소',
        '시작하기',
        'password:시연 코드'
    ])
})

test('Esc 로 닫으면 여는 버튼으로 초점이 돌아온다', async ({ page }) => {
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.getByRole('button', { name: OPEN })).toBeFocused()
})

test('취소 버튼으로도 닫힌다', async ({ page }) => {
    await page
        .getByRole('dialog', { name: OPEN })
        .getByRole('button', { name: '취소' })
        .click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
})
