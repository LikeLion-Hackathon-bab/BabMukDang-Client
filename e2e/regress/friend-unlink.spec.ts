// 친구 끊기: 친구 프로필 맨 아래 "친구 끊기" → 확인 → DELETE /friends/{id} 한 번 → 친구 목록으로 가서 안내.
// 취소하면 요청이 나가지 않고, 이미 친구가 아니면(404) 끊은 것과 같게 안내한다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

const friend = {
    memberId: 2,
    userName: '최서연',
    profileImageUrl: null,
    bio: '점심 같이 먹어요',
    likes: [],
    dislikes: [],
    allergies: []
}

async function setup(
    context: import('@playwright/test').BrowserContext,
    deleteStatus: number,
    calls: string[]
) {
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/2/profile/detail')
            return json(route, ok(friend))
        if (path === '/api/v1/articles/by-author/2')
            return json(route, ok({ content: [], totalElements: 0 }))
        if (method === 'DELETE' && path === '/api/v1/friends/2') {
            calls.push(path)
            await new Promise(r => setTimeout(r, 200))
            if (deleteStatus === 204)
                return route
                    .fulfill({
                        status: 204,
                        headers: {
                            'access-control-allow-origin':
                                'http://127.0.0.1:4317',
                            'access-control-allow-credentials': 'true'
                        }
                    })
                    .then(() => true)
            return json(
                route,
                { code: 'FRIEND_NOT_FOUND', message: '친구가 아니에요.' },
                deleteStatus
            )
        }
    })
    await signIn(context)
}

test('확인하면 한 번만 끊고 친구 목록으로 가서 안내한다', async ({
    context,
    page
}) => {
    const calls: string[] = []
    await setup(context, 204, calls)
    await page.goto('/friend-profile?memberId=2')
    await expect(page.getByText('최서연', { exact: true })).toBeVisible()

    // 브라우저 기본 창 대신 앱 확인창(DS-21). 버튼 이름이 결과를 말한다
    await page.getByRole('button', { name: '친구 끊기' }).click()
    const dialog = page.getByRole('dialog', {
        name: '최서연님과 친구를 끊을까요?'
    })
    await expect(dialog).toContainText('상대에게 알림은 가지 않아요')
    await dialog.getByRole('button', { name: '친구 끊기' }).click()
    await expect(page).toHaveURL(/\/matching\?tab=invitation/)
    expect(calls).toEqual(['/api/v1/friends/2'])
    await expect(page.getByText('친구를 끊었어요.')).toBeVisible()
})

test('취소하면 요청이 나가지 않는다', async ({ context, page }) => {
    const calls: string[] = []
    await setup(context, 204, calls)
    await page.goto('/friend-profile?memberId=2')
    await page.getByRole('button', { name: '친구 끊기' }).click()
    await page.getByRole('dialog').getByRole('button', { name: '취소' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.waitForTimeout(400)
    expect(calls).toEqual([])
    await expect(page).toHaveURL(/\/friend-profile\?memberId=2/)
})

test('이미 친구가 아니면(404) 친구 목록으로 가서 알린다', async ({
    context,
    page
}) => {
    const calls: string[] = []
    await setup(context, 404, calls)
    await page.goto('/friend-profile?memberId=2')
    await page.getByRole('button', { name: '친구 끊기' }).click()
    await page
        .getByRole('dialog')
        .getByRole('button', { name: '친구 끊기' })
        .click()
    await expect(page).toHaveURL(/\/matching\?tab=invitation/)
    await expect(page.getByText('이미 친구가 아니에요.')).toBeVisible()
})

test('서버에 API가 없을 때의 404는 실패로 안내하고 화면에 남는다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/members/2/profile/detail')
            return json(route, ok(friend))
        if (method === 'DELETE' && path === '/api/v1/friends/2')
            return json(route, { status: 404, error: 'Not Found' }, 404)
    })
    await signIn(context)
    await page.goto('/friend-profile?memberId=2')
    await page.getByRole('button', { name: '친구 끊기' }).click()
    await page
        .getByRole('dialog')
        .getByRole('button', { name: '친구 끊기' })
        .click()
    // 실패는 alert 대신 화면 안내(DS-21)
    await expect(
        page.getByText('친구를 끊지 못했어요. 다시 시도해 주세요.')
    ).toBeVisible()
    await expect(page).toHaveURL(/\/friend-profile\?memberId=2/)
})

test('친구를 끊은 뒤 받은 초대를 수락하면 수락할 수 없다고 알리고 거절은 남긴다', async ({
    context,
    page
}) => {
    let accepts = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'GET' && path === '/api/v1/invitations')
            return json(
                route,
                ok([
                    {
                        invitationId: 7,
                        inviterName: '최서연',
                        message: '점심 같이 먹자',
                        inviterId: 2
                    }
                ])
            )
        // 초대장 화면은 한 건 조회를 쓴다(TimeToEat #344)
        if (method === 'GET' && path === '/api/v1/invitations/7')
            return json(
                route,
                ok({
                    invitationId: 7,
                    role: 'RECEIVED',
                    inviterId: 2,
                    inviterName: '최서연',
                    inviteeId: 1,
                    inviteeName: '김민준',
                    message: '점심 같이 먹자',
                    status: 'PENDING',
                    createdAt: new Date().toISOString(),
                    expiresAt: new Date(Date.now() + 3600_000).toISOString(),
                    hasMeeting: false
                })
            )
        if (method === 'POST' && path === '/api/v1/invitations/7/accept') {
            accepts++
            return json(
                route,
                {
                    code: 'INVITATION_NO_LONGER_FRIEND',
                    message: '친구가 아니어서 이 초대를 수락할 수 없어요.'
                },
                403
            )
        }
    })
    await signIn(context)
    await page.goto('/read-invitation/7')
    await page.getByRole('button', { name: '수락하기' }).click()
    await expect(page.getByRole('alert')).toContainText(
        '친구가 아니어서 이 초대를 수락할 수 없어요. 거절만 할 수 있어요.'
    )
    await expect(page.getByRole('button', { name: '거절하기' })).toBeEnabled()
    expect(accepts).toBe(1)
})

test('친구가 아닌 회원에게 초대장을 보내면 친구에게만 보낼 수 있다고 알린다', async ({
    context,
    page
}) => {
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/invitations/send')
            return json(
                route,
                {
                    code: 'INVITATION_NOT_FRIEND',
                    message: '친구에게만 초대를 보낼 수 있어요.'
                },
                400
            )
    })
    await signIn(context)
    await page.goto('/send-invitation/2')
    await page.getByRole('button', { name: '초대장 보내기' }).click()
    await expect(page.getByRole('alert')).toContainText(
        '친구에게만 초대장을 보낼 수 있어요. 친구 목록에서 다시 골라 주세요.'
    )
})
