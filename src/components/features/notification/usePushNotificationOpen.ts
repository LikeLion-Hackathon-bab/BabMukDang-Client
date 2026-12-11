import { useEffect, useRef } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useLocation, useNavigate } from 'react-router-dom'

import {
    PUSH_OPEN_PARAM,
    readPushOpenMessage,
    toInternalPath
} from '@/lib/pushOpen'
import { useAuthStore } from '@/store'

import { resolveOpenPath, useGoToOpenResult } from './useOpenNotification'

/**
 * 푸시 알림을 눌러 온 이동을 알림함 카드와 같은 순서로 연다(C-GP4).
 * - 앱 창이 열려 있으면 firebase 서비스 워커가 창을 앞으로 가져오고 { type, url } 메시지를 보낸다.
 * - 창이 없어 새로 연 대기실 주소는 /noti?pushOpen=<경로> 로 온다.
 * 대기실이면 입장 API 를 먼저 부르고, 끝난 방이면 내 밥약 + 안내. 입장 API 가 다른 이유로 실패하면
 * 예전처럼 주소로 바로 연다(대기실 화면이 소켓 복원으로 처리한다).
 * 로그인 전(세션 복원 중)에는 기다렸다가 토큰이 생기면 연다. Layout 이 한 번 부른다.
 */
export function usePushNotificationOpen() {
    const navigate = useNavigate()
    const location = useLocation()
    const goTo = useGoToOpenResult()
    const queryClient = useQueryClient()
    const accessToken = useAuthStore(s => s.accessToken)
    const pending = useRef<string | null>(null)
    // 같은 주소 항목을 두 번 열지 않는다(StrictMode 에서 effect 가 두 번 돈다)
    const handledKey = useRef<string | null>(null)

    const open = useMutation({
        mutationFn: (path: string) => resolveOpenPath(path),
        onSuccess: goTo,
        onError: (_e, path) => navigate(path),
        // 새 알림이 왔으므로 알림함·안 읽은 수를 다시 받는다
        onSettled: () =>
            queryClient.invalidateQueries({ queryKey: ['notifications'] })
    })
    const openRef = useRef(open.mutate)
    openRef.current = open.mutate
    const tokenRef = useRef(accessToken)
    tokenRef.current = accessToken

    const request = (path: string) => {
        if (tokenRef.current) openRef.current(path)
        else pending.current = path
    }

    // 열린 창: 서비스 워커 메시지
    useEffect(() => {
        const container =
            typeof navigator !== 'undefined'
                ? navigator.serviceWorker
                : undefined
        if (!container) return
        const onMessage = (event: MessageEvent) => {
            const path = readPushOpenMessage(event.data, window.location.origin)
            if (path) request(path)
        }
        container.addEventListener('message', onMessage)
        // addEventListener 만으로는 메시지 큐가 열리지 않는 브라우저가 있다
        container.startMessages?.()
        return () => container.removeEventListener('message', onMessage)
    }, [])

    // 새 창: /noti?pushOpen=<경로>. 쿼리는 열 때 지워 새로고침·뒤로 가기에서 다시 열지 않는다.
    // 로그인 전에는 쿼리를 그대로 둔다. Layout 이 로그인 화면으로 보낼 때 이 주소를 맡겨 두고(FL-02)
    // 로그인 뒤 돌아오면 그때 연다.
    useEffect(() => {
        if (!accessToken) return
        const params = new URLSearchParams(location.search)
        const raw = params.get(PUSH_OPEN_PARAM)
        if (raw === null || handledKey.current === location.key) return
        handledKey.current = location.key
        params.delete(PUSH_OPEN_PARAM)
        const rest = params.toString()
        navigate(
            { pathname: location.pathname, search: rest ? `?${rest}` : '' },
            { replace: true, state: location.state }
        )
        const path = toInternalPath(raw, window.location.origin)
        if (path) open.mutate(path)
    }, [location.search, accessToken])

    // 로그인 뒤 맡겨 둔 이동
    useEffect(() => {
        if (!accessToken || !pending.current) return
        const path = pending.current
        pending.current = null
        open.mutate(path)
    }, [accessToken])
}
