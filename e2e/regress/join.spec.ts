// F32: 두 사람이 마지막 자리를 동시에 누르면 진 사람 화면에는 실패 안내만 나와야 한다.
//      예전에는 성공 대화상자 문구가 미리 DOM 에 있어 진 사람에게도 '참여하기가 완료되었습니다.'가 보였다.
// M1:  참여 완료 대화상자를 닫은 뒤 다른 공고에 참여해도 대화상자가 다시 떠야 한다.
// B-09: 마지막 자리를 채우면 모집 완료 대화상자에서 바로 대기실에 들어간다.
import { expect, test, type Page } from '@playwright/test'
import { announcement, json, mockBackend, ok, signIn } from './support'

const DONE = '참여했어요!'

test('F32 마지막 자리 동시 참여: 진 사람은 실패 안내만 본다', async ({
    browser
}) => {
    // 강태민(10)의 공고, 2명 모집에 1자리 남음
    const posts = [
        announcement(7, 10, '강태민', { targetCount: 2, participants: [] })
    ]
    let taken = false
    let release!: () => void
    const bothArrived = new Promise<void>(r => (release = r))
    let arrived = 0
    const joinRequests: string[] = []

    const open = async (token: 'token-1' | 'token-2') => {
        const context = await browser.newContext()
        await mockBackend(context, async (route, { method, path }) => {
            if (path === '/api/v1/posts') return json(route, ok(posts))
            if (method === 'POST' && path === '/api/v1/participate/7') {
                joinRequests.push(token)
                // 두 요청이 모두 서버에 닿은 뒤 먼저 온 쪽만 성공시킨다
                if (++arrived === 2) release()
                await bothArrived
                if (!taken) {
                    taken = true
                    return json(route, ok(null))
                }
                return json(
                    route,
                    {
                        code: 409,
                        message: '마감되었거나 인원이 가득 찬 공고입니다.'
                    },
                    409
                )
            }
        })
        await signIn(context, token)
        const page = await context.newPage()
        await page.goto('/matching')
        await expect(
            page.getByRole('button', { name: '참여하기' })
        ).toBeVisible()
        return page
    }

    const [a, b] = await Promise.all([open('token-1'), open('token-2')])
    await Promise.all(
        [a, b].map(p => p.getByRole('button', { name: '참여하기' }).click())
    )
    await expect.poll(() => joinRequests.length).toBe(2)

    // 참여 버튼 아래 안내(role=status). 빈 토스트 영역(role=status)은 뺀다
    const notice = (p: Page) => p.getByRole('status').filter({ hasText: /\S/ })
    // 승패는 서버 응답에 따라 버튼 아래 안내 문구로 가른다
    const verdict = async (p: Page) => {
        await expect(notice(p)).toBeVisible()
        return (await notice(p).textContent())?.includes('참여했어요')
            ? 'won'
            : 'lost'
    }
    const results = await Promise.all([verdict(a), verdict(b)])
    expect([...results].sort()).toEqual(['lost', 'won'])
    const loser = results[0] === 'lost' ? a : b
    const winner = loser === a ? b : a

    await expect(notice(loser)).toContainText(
        '모집이 끝났거나 자리가 다 찼어요.'
    )
    await expect(loser.getByText(DONE)).toHaveCount(0)
    await expect(loser.getByRole('dialog')).toHaveCount(0)
    await expect(winner.getByRole('dialog')).toContainText(DONE)
    await a.context().close()
    await b.context().close()
})

test('F32 응답이 오기 전에는 성공 대화상자가 없고, 두 번 눌러도 요청은 1건', async ({
    context,
    page
}) => {
    let calls = 0
    let respond!: () => void
    const gate = new Promise<void>(r => (respond = r))
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/posts')
            return json(route, ok([announcement(7, 10, '강태민')]))
        if (method === 'POST' && path === '/api/v1/participate/7') {
            calls++
            await gate
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/matching')
    await page
        .getByRole('button', { name: '참여하기' })
        .click({ clickCount: 2 })
    await expect(
        page.getByRole('button', { name: '참여하는 중…' })
    ).toBeVisible()
    await expect(page.getByText(DONE)).toHaveCount(0)
    await page.waitForTimeout(300)
    expect(calls).toBe(1)
    respond()
    await expect(page.getByRole('dialog')).toContainText(DONE)
    expect(calls).toBe(1)
})

test('M1 대화상자를 닫은 뒤 다음 공고 참여에도 대화상자가 다시 뜬다', async ({
    context,
    page
}) => {
    const joined = new Set<number>()
    const subscribed: number[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/posts')
            return json(
                route,
                ok(
                    [
                        announcement(7, 10, '강태민'),
                        announcement(8, 11, '이소율')
                    ].map(p => ({ ...p, joinedByMe: joined.has(p.postId) }))
                )
            )
        let m = path.match(/^\/api\/v1\/participate\/(\d+)$/)
        if (method === 'POST' && m) {
            joined.add(Number(m[1]))
            return json(route, ok(null))
        }
        m = path.match(/^\/api\/v1\/subscribe\/(\d+)$/)
        if (method === 'POST' && m) {
            subscribed.push(Number(m[1]))
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/matching')

    await page.getByRole('button', { name: '참여하기' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText(DONE)
    // 이 시험 환경은 웹 푸시 설정이 없어 '푸시 알림 켜기' 대신 '확인'이다(눌러도 아무 일이 없는 버튼은 숨긴다, B-09)
    await expect(
        dialog.getByRole('button', { name: /알림 받기|푸시 알림 켜기/ })
    ).toHaveCount(0)
    await dialog.getByRole('button', { name: '확인' }).click()
    await expect(dialog).toHaveCount(0)

    // 옆 카드(이소율)를 가운데로 옮겨 참여
    await page.getByRole('button', { name: /가운데로 보기/ }).click()
    await expect(page.getByRole('button', { name: '참여하기' })).toBeVisible()
    await page.getByRole('button', { name: '참여하기' }).click()
    await expect(page.getByRole('dialog')).toContainText(DONE)
    await page.getByRole('dialog').getByRole('button', { name: '닫기' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    // 참여자에게는 매칭 완료 알림이 원래 간다. 빈자리 알림 구독(남의 공고용)은 만들지 않는다(E2E-12)
    expect(subscribed).toEqual([])
})

test('B-09 마지막 자리를 채우면 모집 완료 대화상자에서 바로 대기실에 들어간다', async ({
    context,
    page
}) => {
    const entered: string[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (path === '/api/v1/posts')
            return json(
                route,
                ok([
                    announcement(7, 10, '강태민', {
                        targetCount: 2,
                        participants: ['최서연']
                    })
                ])
            )
        if (method === 'POST' && path === '/api/v1/participate/7')
            return json(route, ok({ status: 'JOINED' }))
        // 참여 뒤 다시 받은 공고: 인원이 다 차서 마감
        if (method === 'GET' && path === '/api/v1/posts/7')
            return json(
                route,
                ok({
                    ...announcement(7, 10, '강태민', {
                        targetCount: 2,
                        participants: ['최서연', '김민준']
                    }),
                    status: 'CLOSED',
                    closeReason: 'FULL'
                })
            )
        if (method === 'POST' && /\/enter$/.test(path)) {
            entered.push(path)
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/matching')
    await page.getByRole('button', { name: '참여하기' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toContainText('모집 완료!')
    await expect(dialog).toContainText('대기실에서 약속을 정해요.')
    await dialog.getByRole('button', { name: '대기실 입장하기' }).click()
    await page.waitForURL(url => url.pathname === '/announcement/waiting/7')
    expect(entered).toHaveLength(1)
})
