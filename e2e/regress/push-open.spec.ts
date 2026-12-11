// C-GP4(G-2·G-3): 앱이 열린 채 푸시 알림을 누르면 새 창 없이 그 창이 이동하고, 대기실이면 입장 API 부터 부른다.
// 실제 FCM 은 쓸 수 없어서 dev 서버가 만든 진짜 /firebase-messaging-sw.js 를 등록하고,
// 그 서비스 워커 안에서 notificationclick 이벤트를 직접 만들어 보낸다(FCM 이 넣는 data.FCM_MSG 모양).
// 흉내 이벤트는 사용자 동작이 아니라서 focus()·openWindow() 는 브라우저가 거절한다. 새 창 경로는 그 주소로 직접 연다.
import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { json, mockBackend, ok, signIn } from './support'

test.use({ serviceWorkers: 'allow' })

async function registerPushSw(context: BrowserContext, page: Page) {
    const swReady = context.waitForEvent('serviceworker', {
        predicate: w => w.url().endsWith('/firebase-messaging-sw.js')
    })
    await page.evaluate(() =>
        navigator.serviceWorker.register('/firebase-messaging-sw.js', {
            scope: '/firebase-cloud-messaging-push-scope'
        })
    )
    return swReady
}

type Sw = Awaited<ReturnType<typeof registerPushSw>>

/** 서비스 워커 안에서 알림 클릭을 흉내 낸다. 처리 결과(열린 창 수·openWindow 호출)를 돌려준다. */
function clickNotification(sw: Sw, url: string) {
    return sw.evaluate(async url => {
        const scope = self as unknown as {
            clients: Clients
            dispatchEvent: (e: Event) => boolean
        }
        const opened: string[] = []
        const realOpen = scope.clients.openWindow.bind(scope.clients)
        scope.clients.openWindow = async (u: string | URL) => {
            opened.push(String(u))
            return realOpen(u).catch(() => null)
        }
        let waited: Promise<unknown> = Promise.resolve()
        const event = new Event('notificationclick') as Event & {
            notification: unknown
            action: string
            waitUntil: (p: Promise<unknown>) => void
        }
        Object.assign(event, {
            action: '',
            notification: {
                data: { FCM_MSG: { data: { url } } },
                close: () => {}
            },
            waitUntil: (p: Promise<unknown>) => {
                waited = p
            }
        })
        scope.dispatchEvent(event)
        await waited.catch(() => {})
        scope.clients.openWindow = realOpen
        const windows = await scope.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        })
        return { opened, windows: windows.length }
    }, url)
}

test('G-2·G-3 열린 앱 창에서 대기실 푸시: 새 창 없이 입장 API 후 대기실', async ({
    context,
    page
}) => {
    const entered: string[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && /\/enter$/.test(path)) {
            entered.push(path)
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/profile')
    await expect(page.getByRole('navigation').first()).toBeVisible()
    const sw = await registerPushSw(context, page)

    const result = await clickNotification(sw, '/announcement/waiting/21')
    expect(result.opened).toEqual([])
    await page.waitForURL(u => u.pathname === '/announcement/waiting/21')
    expect(entered).toHaveLength(1)
    expect(entered[0]).toContain('21')
    expect(context.pages()).toHaveLength(1)
})

test('G-2 주소가 다른 일반 푸시도 같은 창이 그 화면으로 간다', async ({
    context,
    page
}) => {
    await mockBackend(context)
    await signIn(context)
    await page.goto('/')
    const sw = await registerPushSw(context, page)
    const result = await clickNotification(sw, '/friends/requests')
    expect(result.opened).toEqual([])
    await page.waitForURL(u => u.pathname === '/friends/requests')
    expect(context.pages()).toHaveLength(1)
})

test('바깥 주소 푸시는 앱 첫 화면으로만 간다', async ({ context, page }) => {
    await mockBackend(context)
    await signIn(context)
    await page.goto('/profile')
    const sw = await registerPushSw(context, page)
    await clickNotification(sw, 'https://evil.example/phish')
    await page.waitForURL(u => u.pathname === '/')
    expect(page.url()).toContain('127.0.0.1')
})

test('G-3 창이 없을 때 여는 /noti?pushOpen= 은 입장 API 후 대기실', async ({
    context,
    page
}) => {
    const entered: string[] = []
    await mockBackend(context, async (route, { method, path }) => {
        if (method === 'POST' && /\/enter$/.test(path)) {
            entered.push(path)
            return json(route, ok(null))
        }
    })
    await signIn(context)
    await page.goto('/noti?pushOpen=%2Finvitation%2Fwaiting%2Fg12')
    await page.waitForURL(u => u.pathname === '/invitation/waiting/g12')
    expect(entered).toHaveLength(1)
    // 뒤로 가면 알림함(쿼리 없이)
    await page.goBack()
    await page.waitForURL(u => u.pathname === '/noti' && u.search === '')
})
