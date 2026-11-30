// F40: 초대장 보내기를 빠르게 두 번 눌러도 요청은 한 번만 나가야 한다.
//      보낸 뒤에는 매칭 > 초대장 탭으로 돌아가 토스트로 알린다(#245).
//      중복이면 Spring 이 409 를 주는데, 예전에는 두 번째 요청이 나가 실패 안내가 성공을 덮었다.
import { expect, test } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

test('두 번 눌러도 초대장 요청은 1건이고, 보낸 뒤 매칭 초대장 탭에서 안내한다', async ({
    context,
    page
}) => {
    const sent: unknown[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/invitations/send') {
            sent.push(route.request().postDataJSON())
            await new Promise(r => setTimeout(r, 300))
            if (sent.length > 1)
                return json(route, { code: 409, message: '중복' }, 409)
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/send-invitation/2')
    const button = page.getByRole('button', { name: '초대장 보내기' })
    await expect(button).toBeEnabled()
    await button.click({ clickCount: 2 })
    // 보낸 뒤에는 이 화면을 닫고 매칭 > 초대장 탭으로 돌아간다(#245)
    await expect(page).toHaveURL(/\/matching\?tab=invitation$/)
    await page.waitForTimeout(500)
    expect(sent).toEqual([{ inviteeId: { id: 2 }, message: '같이 밥 먹을래?' }])
    await expect(page.locator('#toast-region')).toContainText(
        '초대장을 보냈어요.'
    )
    await expect(
        page.getByText('이미 이 친구에게 보낸 초대장이 있어요.')
    ).toHaveCount(0)
})

test('이미 보낸 초대장(409)이면 안내하고 버튼을 막는다', async ({
    context,
    page
}) => {
    let calls = 0
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && path === '/api/v1/invitations/send') {
            calls++
            return json(route, { code: 409, message: '중복' }, 409)
        }
    })
    await signIn(context)
    await page.goto('/send-invitation/2')
    await page.getByRole('button', { name: '초대장 보내기' }).click()
    await expect(page.getByRole('alert')).toContainText(
        '이미 이 친구에게 보낸 초대장이 있어요.'
    )
    await expect(
        page.getByRole('button', { name: '초대장 보내기' })
    ).toBeDisabled()
    expect(calls).toBe(1)
})
