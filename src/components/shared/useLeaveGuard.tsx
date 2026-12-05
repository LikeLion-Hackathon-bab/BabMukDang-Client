import { useCallback, useContext, useEffect, useRef } from 'react'
import { UNSAFE_DataRouterContext, useBlocker } from 'react-router-dom'

import { leaveWarningSkipped } from '@/lib/leaveWarning'

import { ConfirmDialog } from './SheetDialog'

// 작성 중에 화면을 떠나면 한 번 묻는다(DS-16, 디자인 점검 DF2-4).
// - 앱 안 이동(헤더 뒤로, 링크, 시스템·브라우저 뒤로)은 useBlocker 가 잡아 확인 창을 띄운다.
// - 새로고침·탭 닫기는 beforeunload 로 브라우저 기본 경고를 띄운다(문구는 브라우저가 정함).
// - 다음 단계로 가는 길(allowTo)과 저장이 끝난 뒤(release)는 묻지 않는다.
// 같은 화면 안에서 검색값만 바뀌는 이동은 막지 않는다.
// useBlocker 는 데이터 라우터(App 의 createBrowserRouter) 안에서만 쓸 수 있다. 시험처럼 MemoryRouter 로
// 그린 곳에서는 확인 창 없이 지나가도록 확인 창 부분을 따로 된 컴포넌트로 두고 그때만 그린다.
export function useLeaveGuard(
    dirty: boolean,
    options: { allowTo?: string[] } = {}
) {
    const released = useRef(false)
    const inDataRouter = useContext(UNSAFE_DataRouterContext) !== null

    useEffect(() => {
        if (!dirty) return
        const onBeforeUnload = (e: BeforeUnloadEvent) => {
            if (released.current || leaveWarningSkipped()) return
            e.preventDefault()
            // 옛 브라우저는 returnValue 가 있어야 경고를 띄운다
            e.returnValue = ''
        }
        window.addEventListener('beforeunload', onBeforeUnload)
        return () => window.removeEventListener('beforeunload', onBeforeUnload)
    }, [dirty])

    // 저장·보내기가 끝나 바로 다른 화면으로 갈 때 부른다
    const release = useCallback(() => {
        released.current = true
    }, [])

    const dialog = inDataRouter ? (
        <LeaveGuardDialog
            dirty={dirty}
            allowTo={options.allowTo ?? []}
            released={released}
        />
    ) : null

    return { dialog, release }
}

function LeaveGuardDialog({
    dirty,
    allowTo,
    released
}: {
    dirty: boolean
    allowTo: string[]
    released: { current: boolean }
}) {
    const blocker = useBlocker(
        ({ currentLocation, nextLocation }) =>
            dirty &&
            !released.current &&
            currentLocation.pathname !== nextLocation.pathname &&
            !allowTo.includes(nextLocation.pathname)
    )
    if (blocker.state !== 'blocked') return null
    return (
        <ConfirmDialog
            title="작성 중인 내용이 사라져요. 나갈까요?"
            confirmText="나가기"
            cancelText="계속 쓰기"
            danger
            onConfirm={() => blocker.proceed()}
            onClose={() => blocker.reset()}
        />
    )
}
