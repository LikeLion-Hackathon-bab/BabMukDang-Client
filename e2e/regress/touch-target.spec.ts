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

// C-FU6: 시안 간격 때문에 44px 미만으로 남았던 곳. 그림은 그대로 두고 이웃을 덮지 않는 만큼만 넓혔다.
test('음식 칩은 테두리 바깥 위 4px 를 눌러도 골라진다(42px → 44px)', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await signIn(context)
    await page.goto('/profile-edit')
    const chip = page.getByRole('button', { name: '한식' }).first()
    await expect(chip).toHaveAttribute('aria-pressed', 'false')
    const box = (await chip.boundingBox())!
    expect(box.height).toBeLessThan(44)
    await clickOutside(page, box, -4)
    await expect(chip).toHaveAttribute('aria-pressed', 'true')
})

test('댓글 답글 버튼 오른쪽 끝을 눌러도 더보기가 아니라 답글이 눌리고, 더보기는 오른쪽 여백에서 눌린다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/articles/1')
            return json(route, {
                articleId: 1,
                authorId: 2,
                authorUsername: '최서연',
                imageUrl: '',
                mealDate: '2026-11-28',
                mealTime: { hour: 12, minute: 30, second: 0, nano: 0 },
                restaurantName: '공릉 초밥집',
                likeCount: 0,
                commentCount: 1,
                likedByMe: false,
                createdAt: '2026-11-28T12:00:00',
                taggedMemberIds: [],
                restaurant: {
                    placeId: 'p1',
                    placeName: '공릉 초밥집',
                    addressName: '공릉동 123',
                    roadAddressName: '서울 노원구 공릉로 232',
                    phoneNumber: '',
                    placeUrl: '',
                    distance: '500',
                    categoryGroupCode: 'FD6'
                }
            })
        if (method === 'GET' && path === '/api/v1/articles/1/tags')
            return json(route, [])
        if (method === 'GET' && path === '/api/v1/articles/1/comments')
            return json(route, [
                {
                    commentId: 7,
                    authorId: 2,
                    authorUsername: '최서연',
                    parentCommentId: 0,
                    content: '맛있어 보여요',
                    createdAt: '2026-11-28T12:10:00',
                    replies: []
                }
            ])
    })
    await signIn(context)
    await page.goto('/post/1')
    const reply = page.getByRole('button', { name: '최서연님에게 답글 달기' })
    const box = (await reply.boundingBox())!
    // 오른쪽 끝 3px 안쪽. 예전에는 옆 더보기의 ::before 가 이 8px 을 덮었다
    await page.mouse.click(box.x + box.width - 3, box.y + box.height / 2)
    await expect(page.getByText('최서연님에게 답글 다는 중')).toBeVisible()
    await expect(page.getByRole('menu')).toHaveCount(0)
    const kebab = page.getByRole('button', { name: '최서연님 댓글 더보기' })
    const kb = (await kebab.boundingBox())!
    await page.mouse.click(kb.x + kb.width + 15, kb.y + kb.height / 2)
    await expect(kebab).toHaveAttribute('aria-expanded', 'true')
})
