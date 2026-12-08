// 회원 검색·친구 요청(F-REQ, Spring #352 계약): 친구 목록 위 바로가기 → 검색 → 요청 → 친구 프로필(친구 아님) → 요청함 수락.
import { expect, test, type BrowserContext } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

function member(
    memberId: number,
    nickname: string,
    relation: string,
    requestId: number | null = null
) {
    return {
        memberId,
        nickname,
        profileImageUrl: null,
        relation,
        requestId,
        mutualFriendCount: 2
    }
}

type State = {
    sent: string[]
    relation: Record<number, { relation: string; requestId: number | null }>
    received: { requestId: number; memberId: number; nickname: string }[]
}

async function setup(context: BrowserContext, state: State) {
    await mockBackend(context, async (route, { method, path }) => {
        const url = new URL(route.request().url())
        const rel = (id: number) =>
            state.relation[id] ?? { relation: 'NONE', requestId: null }
        if (path === '/api/v1/members/search' && method === 'GET') {
            const q = url.searchParams.get('q') ?? ''
            const all = [
                member(4, '이도윤', 'NONE'),
                member(5, '이도현', 'NONE')
            ]
            return json(
                route,
                ok(
                    all
                        .filter(m => m.nickname.includes(q))
                        .map(m => ({ ...m, ...rel(m.memberId) }))
                )
            )
        }
        if (path === '/api/v1/friends/requests' && method === 'POST') {
            const body = route.request().postDataJSON() as {
                receiverId: number
            }
            state.sent.push(JSON.stringify(body))
            await new Promise(r => setTimeout(r, 150))
            state.relation[body.receiverId] = {
                relation: 'SENT',
                requestId: 21
            }
            return json(
                route,
                ok({ requestId: 21, status: 'PENDING', created: true }),
                201
            )
        }
        const relMatch = path.match(/^\/api\/v1\/friends\/relation\/(\d+)$/)
        if (relMatch) {
            const id = Number(relMatch[1])
            return json(route, ok({ memberId: id, ...rel(id) }))
        }
        // 친구가 아니면 프로필 상세·글을 막는다
        const detail = path.match(
            /^\/api\/v1\/members\/(\d+)\/profile\/detail$/
        )
        if (detail && rel(Number(detail[1])).relation !== 'FRIEND')
            return json(
                route,
                { code: 'FRIEND_ONLY', message: '친구만 볼 수 있습니다.' },
                403
            )
        if (path === '/api/v1/friends/requests/count')
            return json(route, ok({ received: state.received.length }))
        if (path === '/api/v1/friends/requests' && method === 'GET') {
            const box = url.searchParams.get('box') ?? 'received'
            return json(
                route,
                ok(
                    box === 'received'
                        ? state.received.map(r => ({
                              ...r,
                              profileImageUrl: null,
                              createdAt: '2026-11-29T10:00:00',
                              mutualFriendCount: 1
                          }))
                        : []
                )
            )
        }
        const accept = path.match(
            /^\/api\/v1\/friends\/requests\/(\d+)\/accept$/
        )
        if (accept && method === 'POST') {
            const id = Number(accept[1])
            const req = state.received.find(r => r.requestId === id)
            if (!req)
                return json(
                    route,
                    {
                        code: 'FRIEND_REQUEST_CLOSED',
                        message: '이미 처리된 친구 요청입니다.'
                    },
                    409
                )
            state.received = state.received.filter(r => r.requestId !== id)
            state.relation[req.memberId] = {
                relation: 'FRIEND',
                requestId: null
            }
            return json(
                route,
                ok({ memberId: req.memberId, relation: 'FRIEND' })
            )
        }
        if (path === '/api/v1/friends/suggestions')
            return json(route, ok([member(6, '한지민', 'NONE')]))
    })
    await signIn(context)
}

test('친구 목록 위 친구 찾기 → 검색 → 친구 요청은 한 번만 보내고 요청 취소로 바뀐다', async ({
    context,
    page
}) => {
    const state: State = { sent: [], relation: {}, received: [] }
    await setup(context, state)
    await page.goto('/matching?tab=invitation')
    // 추천 친구가 친구 목록 위에 보인다
    await expect(page.getByText('알 수도 있는 친구')).toBeVisible()
    await expect(page.getByText('한지민')).toBeVisible()
    await page.getByRole('link', { name: '친구 찾기' }).click()
    await expect(page).toHaveURL(/\/members\/search$/)

    const box = page.getByLabel('이름 검색')
    await box.fill('이')
    await expect(page.getByText('2자 이상 입력해 주세요.')).toBeVisible()
    await box.fill('이도윤')
    const send = page.getByRole('button', { name: '이도윤님에게 친구 요청' })
    await send.dblclick()
    await expect(
        page.getByRole('button', { name: '이도윤님에게 보낸 친구 요청 취소' })
    ).toBeVisible()
    expect(state.sent).toEqual([JSON.stringify({ receiverId: 4 })])
    await expect(page.getByText('친구 요청을 보냈어요.')).toBeVisible()

    await box.fill('없는사람')
    // 결과가 없으면 막다른 길 대신 초대 링크 길을 준다(C-UX6)
    await expect(
        page.getByText('‘없는사람’ 이름의 친구를 찾지 못했어요')
    ).toBeVisible()
    await expect(
        page.getByRole('button', { name: '친구 초대 링크 보내기' })
    ).toBeVisible()
})

test('친구가 아닌 회원 프로필은 이름과 친구 요청 버튼을 보이고 친구 끊기는 없다', async ({
    context,
    page
}) => {
    const state: State = { sent: [], relation: {}, received: [] }
    await setup(context, state)
    await page.goto('/members/search')
    await page.getByLabel('이름 검색').fill('이도현')
    await page.getByRole('link', { name: '이도현 프로필 보기' }).click()
    await expect(page).toHaveURL(/\/friend-profile\?memberId=5$/)
    await expect(
        page.getByRole('heading', { name: '이도현', exact: true })
    ).toBeVisible()
    await expect(
        page.getByText('친구가 되면 프로필과 밥 인증을 볼 수 있어요.')
    ).toBeVisible()
    await expect(
        page.getByRole('button', { name: '이도현님에게 친구 요청' })
    ).toBeVisible()
    await expect(page.getByRole('button', { name: '친구 끊기' })).toHaveCount(0)
})

test('받은 요청 뱃지 → 요청함에서 수락하면 친구가 된다', async ({
    context,
    page
}) => {
    const state: State = {
        sent: [],
        relation: { 2: { relation: 'RECEIVED', requestId: 7 } },
        received: [{ requestId: 7, memberId: 2, nickname: '최서연' }]
    }
    await setup(context, state)
    await page.goto('/matching?tab=invitation')
    await page.getByRole('link', { name: '받은 친구 요청 1개' }).click()
    await expect(page).toHaveURL(/\/friends\/requests$/)
    await page
        .getByRole('button', { name: '최서연님의 친구 요청 수락' })
        .click()
    await expect(page.getByText('최서연님과 친구가 됐어요.')).toBeVisible()
    await expect(page.getByText('받은 친구 요청이 없어요.')).toBeVisible()
})

test('요청함 탭은 주소(box)로 바뀌고 빈 상태를 보인다', async ({
    context,
    page
}) => {
    const state: State = { sent: [], relation: {}, received: [] }
    await setup(context, state)
    await page.goto('/friends/requests')
    await expect(page.getByRole('tab', { name: '받은 요청' })).toHaveAttribute(
        'aria-selected',
        'true'
    )
    await page.getByRole('tab', { name: '보낸 요청' }).click()
    await expect(page).toHaveURL(/box=sent/)
    await expect(page.getByText('보낸 친구 요청이 없어요.')).toBeVisible()
})
