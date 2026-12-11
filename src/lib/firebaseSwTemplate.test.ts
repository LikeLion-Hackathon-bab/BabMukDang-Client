// 실제 서비스 워커 템플릿(src/firebase-messaging-sw.js)을 vite.config.ts 와 같은 방법으로 만들고
// node:vm 에서 돌려 notificationclick 을 직접 보낸다(C-GP4). 실제 FCM 없이 클릭 처리만 본다.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import ts from 'typescript'
import { describe, expect, it, vi } from 'vitest'
import {
    PUSH_OPEN_CORE_MARK,
    renderFirebaseSw,
    stripEsmExports
} from './firebaseSwTemplate'

const ROOT = path.resolve(__dirname, '../..')
const ORIGIN = 'https://app.test'

function buildSw() {
    const template = readFileSync(
        path.join(ROOT, 'src/firebase-messaging-sw.js'),
        'utf8'
    )
    const pushOpenCoreJs = ts.transpileModule(
        readFileSync(path.join(ROOT, 'src/lib/pushOpen.ts'), 'utf8'),
        {
            compilerOptions: {
                target: ts.ScriptTarget.ES2020,
                module: ts.ModuleKind.ESNext
            }
        }
    ).outputText
    return renderFirebaseSw(template, {
        configJson: 'null',
        versionJson: '"12.0.0"',
        pushOpenCoreJs
    })
}

type FakeClient = {
    url: string
    focused: boolean
    postMessage: ReturnType<typeof vi.fn>
    focus: ReturnType<typeof vi.fn>
}
const fakeClient = (url: string, focused = false): FakeClient => ({
    url,
    focused,
    postMessage: vi.fn(),
    focus: vi.fn(async () => undefined)
})

async function click(
    data: unknown,
    windows: FakeClient[],
    opts: { action?: string; extraListener?: () => void } = {}
) {
    const listeners: ((e: unknown) => void)[] = []
    const matchAll = vi.fn(async () => windows)
    const openWindow = vi.fn(async () => null)
    const self = {
        location: { origin: ORIGIN },
        addEventListener: (type: string, fn: (e: unknown) => void) => {
            if (type === 'notificationclick') listeners.push(fn)
        },
        clients: { matchAll, openWindow }
    }
    vm.runInNewContext(buildSw(), {
        self,
        URL,
        encodeURIComponent,
        importScripts: () => {
            throw new Error('설정이 없으면 불리면 안 된다')
        }
    })
    if (opts.extraListener) listeners.push(opts.extraListener)
    let waited: Promise<unknown> | null = null
    let stopped = false
    const close = vi.fn()
    const event = {
        action: opts.action ?? '',
        notification: { data, close },
        stopImmediatePropagation: () => {
            stopped = true
        },
        waitUntil: (p: Promise<unknown>) => {
            waited = p
        }
    }
    for (const l of listeners) {
        if (stopped) break
        l(event)
    }
    await waited
    return { matchAll, openWindow, close, stopped, waited }
}

describe('서비스 워커 템플릿 만들기', () => {
    it('표시 줄 자리에 함수가 들어가고 import·export 가 없다', () => {
        const sw = buildSw()
        expect(sw).not.toContain(PUSH_OPEN_CORE_MARK)
        expect(sw).toContain('function planPushClick')
        expect(sw).not.toMatch(/^\s*(import|export)\b/m)
        expect(sw).toContain('const firebaseConfig = null')
    })
    it('export 가 남으면 실패', () => {
        expect(() => stripEsmExports('export default 1')).toThrow()
        expect(
            stripEsmExports('export const a = 1\nexport function b() {}')
        ).toBe('const a = 1\nfunction b() {}')
    })
})

describe('notificationclick(C-GP4·G-2·G-3)', () => {
    const fcm = (url: string) => ({ FCM_MSG: { data: { url } } })

    it('앱 창이 열려 있고 주소가 달라도 새 창 없이 그 창을 앞으로 + 메시지', async () => {
        const app = fakeClient(`${ORIGIN}/`)
        const r = await click(fcm('/post/3?comment=4'), [app])
        expect(r.matchAll).toHaveBeenCalledWith({
            type: 'window',
            includeUncontrolled: true
        })
        expect(r.openWindow).not.toHaveBeenCalled()
        expect(app.focus).toHaveBeenCalledTimes(1)
        expect(app.postMessage).toHaveBeenCalledWith({
            type: 'bmd:push-open',
            url: '/post/3?comment=4'
        })
        expect(r.close).toHaveBeenCalled()
        expect(r.stopped).toBe(true) // Firebase SDK 기본 처리(새 창)를 막는다
    })

    it('여러 창이면 앞에 있던 창, 다른 출처 창은 무시', async () => {
        const other = fakeClient('https://other.test/', true)
        const back = fakeClient(`${ORIGIN}/profile`)
        const front = fakeClient(`${ORIGIN}/noti`, true)
        const r = await click(fcm('/coupon'), [other, back, front])
        expect(front.postMessage).toHaveBeenCalled()
        expect(back.postMessage).not.toHaveBeenCalled()
        expect(other.postMessage).not.toHaveBeenCalled()
        expect(r.openWindow).not.toHaveBeenCalled()
    })

    it('대기실 푸시도 열린 창에 경로만 넘긴다(앱이 입장 API 부터)', async () => {
        const app = fakeClient(`${ORIGIN}/`)
        await click(fcm('/announcement/waiting/21'), [app])
        expect(app.postMessage).toHaveBeenCalledWith({
            type: 'bmd:push-open',
            url: '/announcement/waiting/21'
        })
    })

    it('창이 없으면 새 창. 대기실은 /noti?pushOpen= 으로', async () => {
        const r1 = await click(fcm('/post/1'), [])
        expect(r1.openWindow).toHaveBeenCalledWith(`${ORIGIN}/post/1`)
        const r2 = await click(fcm('/invitation/waiting/g12'), [
            fakeClient('https://other.test/')
        ])
        expect(r2.openWindow).toHaveBeenCalledWith(
            `${ORIGIN}/noti?pushOpen=%2Finvitation%2Fwaiting%2Fg12`
        )
    })

    it('바깥 주소는 버리고 첫 화면', async () => {
        const app = fakeClient(`${ORIGIN}/`)
        await click(fcm('https://evil.test/phish'), [app])
        expect(app.postMessage).toHaveBeenCalledWith({
            type: 'bmd:push-open',
            url: '/'
        })
        const r = await click({ url: '//evil.test/x' }, [])
        expect(r.openWindow).toHaveBeenCalledWith(`${ORIGIN}/`)
    })

    it('focus 가 거절돼도(브라우저 정책) 메시지는 이미 갔다', async () => {
        const app = fakeClient(`${ORIGIN}/`)
        app.focus.mockRejectedValueOnce(new Error('not allowed'))
        await click(fcm('/coupon'), [app])
        expect(app.postMessage).toHaveBeenCalled()
    })

    it('알림 버튼(action) 클릭은 건드리지 않는다', async () => {
        const app = fakeClient(`${ORIGIN}/`)
        const r = await click(fcm('/coupon'), [app], { action: 'x' })
        expect(r.matchAll).not.toHaveBeenCalled()
        expect(r.close).not.toHaveBeenCalled()
    })
})
