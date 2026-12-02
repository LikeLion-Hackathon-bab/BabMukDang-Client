// C-F30: '나의 공고' 카드에 긴 메시지와 참여자가 많으면 카드 아래가 잘리거나 마감 버튼과 겹쳤다.
// 메시지는 두 줄 말줄임, 참여자는 카드 안 상자에서 스크롤로 모두 볼 수 있어야 한다.
import { expect, test } from '@playwright/test'
import { announcement, json, mockBackend, ok, signIn } from './support'

const NAMES = [
    '김민준',
    '최서연',
    '박지윤',
    '이소율',
    '강태민',
    '정하늘',
    '한도윤',
    '오세린',
    '윤지호',
    '서다은'
]

test('C-F30 좁은 화면에서 참여자 10명, 긴 메시지: 겹침 없이 모두 볼 수 있다', async ({
    context,
    page
}) => {
    await page.setViewportSize({ width: 320, height: 640 })
    const mine = {
        ...announcement(9, 1, '김민준', {
            targetCount: 10,
            participants: NAMES
        }),
        message: '가'.repeat(100),
        location: '서울특별시노원구공릉로232서울과학기술대학교정문앞편의점'
    }
    await mockBackend(context, async (route, { path }) => {
        if (path === '/api/v1/posts') return json(route, ok([mine]))
    })
    await signIn(context)
    await page.goto('/matching')
    await page.locator('button[aria-label^="공고 패널"]').click()

    const close = page.getByRole('button', { name: '지금 마감하기' })
    await expect(close).toBeVisible()
    const list = page.getByRole('group', { name: '함께 하는 친구' })
    await expect(list.getByRole('listitem')).toHaveCount(NAMES.length)

    // 카드(목록을 감싼 상자)와 마감 버튼이 겹치지 않는다
    const card = list.locator('xpath=ancestor::div[contains(@class,"h-353")]')
    await page.waitForTimeout(400)
    const cb = (await card.boundingBox())!
    const bb = (await close.boundingBox())!
    expect(bb.y).toBeGreaterThanOrEqual(cb.y + cb.height - 1)

    // 마지막 참여자도 스크롤하면 카드 안에 보인다
    const last = list.getByText(NAMES[NAMES.length - 1])
    await last.scrollIntoViewIfNeeded()
    const lb = (await last.boundingBox())!
    expect(lb.y + lb.height).toBeLessThanOrEqual(cb.y + cb.height)
})
