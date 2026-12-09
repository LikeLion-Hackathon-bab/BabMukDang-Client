import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'

const REGION_ID = 'toast-region'

// 화면 아래 토스트 자리. 대기실 단계 안내(ToastMessage)와 저장 실패·동점 안내(ActionToast)가
// 같은 위치(bottom-114)에 따로 떠 글자가 겹쳤다. 모든 토스트를 이 한 자리에 세로로 쌓는다.
function getRegion(): HTMLElement | null {
    if (typeof document === 'undefined') return null
    let region = document.getElementById(REGION_ID)
    if (!region) {
        region = document.createElement('div')
        region.id = REGION_ID
        region.className =
            // 열린 공고 시트(z-520)·탭바(z-500) 위, 확인 창(z-2000~3000) 아래(DS-17)
            'pointer-events-none w-app fixed left-1/2 z-600 flex -translate-x-1/2 flex-col px-20'
        // 기본 114px. 글쓰기 버튼이 떠 있는 화면은 그 버튼이 --toast-bottom 으로 위로 올린다.
        region.style.bottom = 'var(--toast-bottom, 114px)'
        document.body.appendChild(region)
    }
    return region
}

// 닫힌 토스트는 높이를 0으로 접어(grid-rows 0fr) 다른 토스트를 밀어 올리지 않는다.
// role=status 상자는 늘 남겨 두어 내용이 바뀔 때 화면 읽기 프로그램이 읽게 한다.
// placement='top' 은 머리 영역 바로 아래에 띄운다. 댓글 화면처럼 아래 입력창이 토스트 자리를 가리는 화면에서 쓴다.
export function Toast({
    open,
    children,
    placement = 'bottom'
}: {
    open: boolean
    children?: ReactNode
    placement?: 'bottom' | 'top'
}) {
    const toast = (
        <div
            role="status"
            aria-live="polite"
            className={`grid transition-[grid-template-rows,opacity] duration-300 ${
                open
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] overflow-hidden opacity-0'
            }`}>
            <div className="min-h-0">
                {children ? (
                    <div className="pt-8">
                        <div className="text-14 rounded-12 flex items-center justify-center bg-black/80 px-16 py-21 text-center break-words text-white shadow-lg">
                            {children}
                        </div>
                    </div>
                ) : null}
            </div>
        </div>
    )
    if (placement === 'top')
        return (
            <div className="w-app pointer-events-none fixed top-60 left-1/2 z-50 -translate-x-1/2 px-20">
                {toast}
            </div>
        )
    const region = getRegion()
    return region ? createPortal(toast, region) : toast
}
