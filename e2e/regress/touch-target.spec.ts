// C-AX6: 그림 크기는 그대로 두고 손가락이 닿는 곳만 넓혔다(::before, 입력칸 위아래 여백).
// 넓힌 자리(보이는 테두리 바깥)를 눌러도 그 버튼·입력칸이 받는지 본다.
// 휴대폰 Chrome 은 탭을 가까운 버튼으로 옮겨 주기도 해서(touch adjustment) 시험은 옮김 없는 마우스 클릭으로 본다.
import { expect, test, type Page } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const meeting = {
    id: 1,
    participants: [
        { userId: 1, name: '김민준' },
        { userId: 2, name: '최서연' }
    ],
    location: '공릉역 2번 출구',
    time: '2027-01-02T13:00',
    restaurant: '확정 초밥집',
    isCompleted: false,
    restaurantType: '일식',
    type: 'ANNOUNCEMENT',
    detailPath: '/meetings/1',
    status: 'CONFIRMED',
    canCancel: true,
    canLeave: false,
    completion: 'UPCOMING',
    myAttendance: null,
    canConfirmAttendance: false,
    place: null
}

/** 요소의 보이는 상자에서 dy 만큼 떨어진 가로 가운데 점을 누른다 */
async function clickOutside(
    page: Page,
    box: { x: number; y: number; width: number; height: number },
    dy: number
) {
    const y = dy < 0 ? box.y + dy : box.y + box.height + dy
    await page.mouse.click(box.x + box.width / 2, y)
}

test('취소 이유 칩은 테두리 위 2px 를 눌러도 골라진다(39px → 45px)', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/meetings')
            return json(route, ok([meeting]))
        if (method === 'GET' && path === '/api/v1/meetings/1')
            return json(route, ok(meeting))
    })
    await signIn(context)
    await page.goto('/meeting?detail=ANNOUNCEMENT:1')
    await page.getByRole('button', { name: '밥약 취소하기' }).first().click()
    const chip = page.getByRole('button', { name: '몸이 좋지 않아요' })
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    const box = (await chip.boundingBox())!
    expect(box.height).toBeLessThan(44)
    await clickOutside(page, box, -2)
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
})

test('검색 칸은 둥근 테두리 안 위쪽 여백을 눌러도 입력이 잡힌다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await signIn(context)
    await page.goto('/members/search')
    const input = page.getByRole('searchbox')
    await input.blur()
    await expect(input).not.toBeFocused()
    // 둥근 칸(입력칸의 부모)의 위 끝에서 3px 아래
    const pill = (await input.locator('..').boundingBox())!
    await page.mouse.click(pill.x + pill.width / 2, pill.y + 3)
    await expect(input).toBeFocused()
})
