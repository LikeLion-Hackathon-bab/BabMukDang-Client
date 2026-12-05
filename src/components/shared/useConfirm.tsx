import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'

import { ConfirmDialog } from './SheetDialog'

// 브라우저 기본 확인창(window.confirm) 대신 앱 확인창(DS-21, 디자인 점검 DW4-11).
// 기본 창은 버튼이 '확인/취소'뿐이고 맨 위에 도메인이 찍힌다. 앱 창은 버튼에 결과를 쓴다(예: [삭제하기][취소]).
// const { ask, dialog } = useConfirm(); if (!(await ask({...}))) return; 그리고 dialog 를 화면에 그린다.
export interface ConfirmOptions {
    title: string
    description?: ReactNode
    confirmText: string
    cancelText?: string
    // 되돌릴 수 없는 동작이면 주황(primary-700)으로 강조
    danger?: boolean
}

export type AskConfirm = (options: ConfirmOptions) => Promise<boolean>

export function useConfirm(): { ask: AskConfirm; dialog: ReactNode } {
    const [request, setRequest] = useState<ConfirmOptions | null>(null)
    const resolver = useRef<((ok: boolean) => void) | null>(null)

    const ask = useCallback<AskConfirm>(options => {
        // 앞 요청이 열려 있으면 취소로 끝낸다
        resolver.current?.(false)
        return new Promise<boolean>(resolve => {
            resolver.current = resolve
            setRequest(options)
        })
    }, [])

    // 창이 열린 채 화면이 사라지면 기다리던 쪽을 취소로 끝낸다
    useEffect(
        () => () => {
            resolver.current?.(false)
            resolver.current = null
        },
        []
    )

    const finish = (ok: boolean) => {
        resolver.current?.(ok)
        resolver.current = null
        setRequest(null)
    }

    const dialog = request ? (
        <ConfirmDialog
            title={request.title}
            description={request.description}
            confirmText={request.confirmText}
            cancelText={request.cancelText ?? '취소'}
            danger={request.danger}
            onConfirm={() => finish(true)}
            onClose={() => finish(false)}
        />
    ) : null

    return { ask, dialog }
}
