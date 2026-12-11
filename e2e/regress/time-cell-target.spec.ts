// C-FU10: 조율방 시간표 칸은 손가락이 닿는 높이가 26px 였다(보이는 24 + 틈 2).
// 칸(option)을 44px 로 틈 없이 붙이고 보이는 막대는 안쪽에 그렸다. 누름은 표 전체가 받고 y 로 칸을 정하므로,
// 칸 상자 높이와 함께 칸 위·아래 끝을 눌렀을 때 바로 그 칸이 골라지는지 본다.
// 휴대폰 Chrome 은 탭을 가까운 곳으로 옮겨 주기도 해서 옮김 없는 마우스 클릭으로 본다(C-AX6·C-FU6 와 같음).
import { expect, test, type Page } from '@playwright/test'
import { mockBackend, signIn } from './support'

async function openTime(page: Page) {
    await page.goto('/announcement/time/time-1')
    await expect(page.getByRole('option')).toHaveCount(32)
    // 이 하네스에는 Socket 이 없어 단계 화면이 '연결하는 중' 잠금(inert) 상태다.
    // 이 시험은 표의 칸 계산만 보므로 잠금만 푼다(연결 상태가 그대로라 React 가 다시 걸지 않는다).
    await page.evaluate(() =>
        document
            .querySelectorAll('[inert]')
            .forEach(el => el.removeAttribute('inert'))
    )
}

const picked = (page: Page) =>
    page
        .getByRole('option')
        .evaluateAll(els =>
            els.flatMap((el, i) =>
                el.getAttribute('aria-selected') === 'true' ? [i] : []
            )
        )

for (const width of [360, 390]) {
    test.describe(`${width}px 폭`, () => {
        test.use({ viewport: { width, height: 800 } })
        test.beforeEach(async ({ context }) => {
            await mockBackend(context)
            await signIn(context)
        })

        test('시간 칸 32개가 모두 44px 이상이고 서로 겹치지 않는다', async ({
            page
        }) => {
            await openTime(page)
            const boxes = await page.getByRole('option').evaluateAll(els =>
                els.map(el => {
                    const r = el.getBoundingClientRect()
                    return { top: r.top, bottom: r.bottom, h: r.height }
                })
            )
            for (const [i, b] of boxes.entries()) {
                expect(b.h, `칸 ${i}`).toBeGreaterThanOrEqual(44)
                if (i > 0)
                    expect(b.top, `칸 ${i} 위 끝`).toBeGreaterThanOrEqual(
                        boxes[i - 1].bottom - 0.5
                    )
            }
        })

        test('칸 가운데에서 위아래 21.5px(누르는 높이 44px)와 칸 위·아래 끝 1px 를 눌러도 그 칸이 골라진다', async ({
            page
        }) => {
            await openTime(page)
            for (const i of [0, 1, 15, 16, 30, 31]) {
                const cell = page.getByRole('option').nth(i)
                await cell.scrollIntoViewIfNeeded()
                const box = (await cell.boundingBox())!
                const x = box.x + box.width / 2
                const mid = box.y + box.height / 2
                for (const y of [
                    mid - 21.5,
                    mid + 21.5,
                    box.y + 1,
                    box.y + box.height - 1
                ]) {
                    await page.mouse.click(x, y)
                    expect(
                        await picked(page),
                        `칸 ${i}, y=${y - box.y}`
                    ).toEqual([i])
                    // 같은 자리를 다시 누르면 풀린다
                    await page.mouse.click(x, y)
                    expect(await picked(page)).toEqual([])
                }
            }
        })
    })
}
