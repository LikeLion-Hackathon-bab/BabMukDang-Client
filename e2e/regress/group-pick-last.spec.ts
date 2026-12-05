// C-03/D-11: 그룹 초대 고르기 모드에서 목록 끝까지 내려도 마지막 친구가 아래 고정 막대에 가려 고를 수 없었다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const names = ['최서연', '박지윤', '이도현', '김서윤', '정하늘', '한지우']

for (const [width, height] of [
    [393, 852],
    [320, 568]
]) {
    test(`${width}px: 목록 끝의 친구도 가리지 않고 줄을 눌러 고른다`, async ({
        context,
        page
    }) => {
        await page.setViewportSize({ width, height })
        await mockBackend(context, async (route, { path }) => {
            if (path === '/api/v1/friends/me/meals')
                return json(
                    route,
                    ok(
                        names.map((userName, i) => ({
                            memberId: i + 2,
                            userName,
                            profileImageUrl: '',
                            hungry: i % 2 === 0,
                            label: ''
                        }))
                    )
                )
        })
        await signIn(context, 'token-1')
        await page.goto('/matching?tab=invitation')
        await page.getByRole('button', { name: '여러 명 함께 초대' }).click()
        await page.locator('main').evaluate(m => (m.scrollTop = m.scrollHeight))

        const last = page.getByRole('checkbox', {
            name: '한지우 그룹 초대에 넣기'
        })
        const box = (await last.boundingBox())!
        // 체크 상자 가운데를 실제로 덮고 있는 것이 체크 상자 자신이어야 한다(막대·내비가 아니라)
        const hit = await page.evaluate(
            ({ x, y }) =>
                document.elementFromPoint(x, y)?.getAttribute('aria-label'),
            { x: box.x + box.width / 2, y: box.y + box.height / 2 }
        )
        expect(hit).toBe('한지우 그룹 초대에 넣기')

        // 이름을 눌러도 고른다. 프로필로 넘어가지 않는다.
        await page.getByText('한지우', { exact: true }).click()
        await expect(last).toBeChecked()
        expect(new URL(page.url()).pathname).toBe('/matching')
    })
}
