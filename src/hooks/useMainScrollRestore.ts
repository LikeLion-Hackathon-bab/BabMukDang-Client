import { RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import { Location, NavigationType } from 'react-router-dom'

import {
    canReach,
    flushScrollMemory,
    readScrollMemory,
    writeScrollMemory
} from '@/lib/scrollMemory'

// 스스로 위치를 되돌리는 화면. 받아 둔 쪽 수만큼 더 받은 뒤 되돌리므로 여기서는 손대지 않는다.
const SELF_RESTORE_PATHS = ['/bob-check-history']
// 데이터가 늦게 와서 높이가 모자라면 이만큼만 기다린다. 그 뒤에는 닿는 데까지만 둔다.
const WAIT_MS = 3000

/**
 * <main> 스크롤 위치를 열람 기록 칸(location.key)마다 기억하고 되돌린다(ST-01·FL-04).
 * - 새 화면으로 갈 때(PUSH·REPLACE)는 맨 위에서 시작한다(경로가 바뀔 때만, 쿼리만 바뀌면 그대로).
 * - 뒤로·앞으로 가기(POP)는 그 칸에서 보던 위치로 되돌린다. 기록이 없으면 맨 위.
 * - 목록이 아직 짧으면(캐시가 비어 다시 받는 중) 높이가 생길 때까지 프레임마다 다시 본다.
 *   그 사이 사용자가 직접 스크롤하면(터치·휠·키) 되돌리기를 멈춘다.
 */
export function useMainScrollRestore(
    mainRef: RefObject<HTMLElement | null>,
    location: Pick<Location, 'key' | 'pathname'>,
    navType: NavigationType
) {
    const keyRef = useRef(location.key)
    const prevPath = useRef<string | null>(null)
    const pending = useRef<{
        key: string
        target: number
        until: number
    } | null>(null)

    // 스크롤할 때마다 지금 칸의 위치를 적는다(프레임당 한 번).
    useEffect(() => {
        const main = mainRef.current
        if (!main) return
        let frame = 0
        const onScroll = () => {
            // 되돌리는 중에 높이에 걸려 잘린 값이 목표를 덮어쓰지 않게 한다
            if (pending.current || frame) return
            const key = keyRef.current
            frame = requestAnimationFrame(() => {
                frame = 0
                // 그 사이 다른 화면으로 바뀌었으면 적지 않는다(줄어든 높이에 잘린 값일 수 있다)
                if (keyRef.current === key)
                    writeScrollMemory(key, main.scrollTop)
            })
        }
        const stopRestoring = () => {
            pending.current = null
        }
        const flush = () => flushScrollMemory()
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') flush()
        }
        main.addEventListener('scroll', onScroll, { passive: true })
        main.addEventListener('touchstart', stopRestoring, { passive: true })
        main.addEventListener('wheel', stopRestoring, { passive: true })
        main.addEventListener('keydown', stopRestoring)
        window.addEventListener('pagehide', flush)
        document.addEventListener('visibilitychange', onVisibility)
        return () => {
            cancelAnimationFrame(frame)
            main.removeEventListener('scroll', onScroll)
            main.removeEventListener('touchstart', stopRestoring)
            main.removeEventListener('wheel', stopRestoring)
            main.removeEventListener('keydown', stopRestoring)
            window.removeEventListener('pagehide', flush)
            document.removeEventListener('visibilitychange', onVisibility)
        }
    }, [mainRef])

    // 그리기 전에 위치를 정해야 맨 위가 한 번 보였다가 내려가는 일이 없다.
    useLayoutEffect(() => {
        const main = mainRef.current
        const pathChanged = prevPath.current !== location.pathname
        prevPath.current = location.pathname
        keyRef.current = location.key
        pending.current = null
        if (!main) return
        if (navType !== 'POP') {
            if (pathChanged) main.scrollTop = 0
            return
        }
        if (SELF_RESTORE_PATHS.includes(location.pathname)) return
        const key = location.key
        const target = readScrollMemory(key) ?? 0
        main.scrollTop = target
        if (canReach(target, main.scrollHeight, main.clientHeight)) return
        // 아직 짧다. 높이가 생길 때까지 기다렸다가 한 번 더 둔다.
        pending.current = { key, target, until: performance.now() + WAIT_MS }
        let frame = requestAnimationFrame(function retry() {
            const p = pending.current
            if (!p || p.key !== keyRef.current) return
            if (canReach(p.target, main.scrollHeight, main.clientHeight)) {
                main.scrollTop = p.target
                pending.current = null
                return
            }
            if (performance.now() > p.until) {
                pending.current = null
                writeScrollMemory(key, main.scrollTop)
                return
            }
            frame = requestAnimationFrame(retry)
        })
        return () => cancelAnimationFrame(frame)
    }, [location.key, location.pathname, navType, mainRef])
}
