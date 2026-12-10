import { useEffect, useState } from 'react'
import { registerRoomConnectionBand } from '@/lib/networkStatus'

/**
 * 조율방 연결 상태 띠(ST-03·ST-04·FL-06).
 * - connecting·retrying: 자동으로 다시 붙는 중이다. 짧은 끊김에 번쩍이지 않게 0.8초 뒤에 보인다.
 * - lost: 다시 붙기를 그만뒀다. 다시 시도·나가기를 보인다.
 * - denied: 다시 붙어도 안 되는 거절(대기실 멤버 아님 등). 홈으로만 안내한다.
 * - replaced: 다른 탭(또는 기기)이 연결을 가져갔다. 스스로 다시 붙지 않고 '여기서 계속하기'만 둔다(C-FU2).
 * - busy: 사용자 연결이 너무 많다는 거절이 이어진다. 안 쓰는 탭을 닫고 다시 시도하라고 안내한다(C-FU2).
 * - back: 다시 붙었다고 2초 동안 알린다.
 * 화면 위쪽에 겹쳐 뜨므로(fixed) 아래 단계 화면을 밀지 않는다.
 */
export type RoomLinkState =
    | 'online'
    | 'connecting'
    | 'retrying'
    | 'lost'
    | 'denied'
    | 'replaced'
    | 'busy'
    | 'back'

export const BANNER_DELAY_MS = 800

export function RoomConnectionBanner({
    state,
    onRetry,
    onLeave,
    onHome
}: {
    state: RoomLinkState
    onRetry: () => void
    onLeave: () => void
    onHome: () => void
}) {
    const waiting = state === 'connecting' || state === 'retrying'
    // 띠가 있는 동안 아래쪽 오프라인 안내를 끈다(C-FE14)
    useEffect(() => registerRoomConnectionBand(), [])
    const [shown, setShown] = useState(false)
    useEffect(() => {
        if (!waiting) {
            setShown(false)
            return
        }
        const t = setTimeout(() => setShown(true), BANNER_DELAY_MS)
        return () => clearTimeout(t)
    }, [waiting])

    if (state === 'online' || (waiting && !shown)) return null
    return (
        <div className="inset-x-app pointer-events-none fixed top-0 z-[1100] px-12 pt-[calc(env(safe-area-inset-top)+8px)]">
            {waiting || state === 'back' ? (
                <div className="rounded-12 bg-gray-7 shadow-drop-1 flex min-h-44 items-center gap-8 py-0 pr-4 pl-16 text-white">
                    {waiting && (
                        <span
                            aria-hidden="true"
                            className="size-14 shrink-0 rounded-full border-2 border-white/40 border-t-white motion-safe:animate-spin"
                        />
                    )}
                    <p
                        role="status"
                        aria-live="polite"
                        className="text-body2-semibold min-w-0 flex-1 py-10 break-keep">
                        {state === 'back'
                            ? '다시 연결됐어요.'
                            : state === 'connecting'
                              ? '대기실에 연결하는 중…'
                              : '연결이 끊겼어요. 다시 연결하는 중…'}
                    </p>
                    {/* 기다리는 동안 화면이 잠겨 있으므로 나가는 길을 늘 둔다(FL-06) */}
                    {waiting && (
                        <button
                            type="button"
                            onClick={onLeave}
                            className="text-body2-semibold pointer-events-auto min-h-44 shrink-0 px-12 text-white/80">
                            나가기
                        </button>
                    )}
                </div>
            ) : (
                <div
                    role="alert"
                    className="rounded-12 bg-primary-100 shadow-drop-1 pointer-events-auto flex flex-col gap-8 px-16 py-12">
                    <p className="text-body2-semibold text-gray-8 break-keep">
                        {state === 'denied'
                            ? '이 대기실에 들어갈 수 없어요. 참여 중인 밥약인지 홈에서 확인해 주세요.'
                            : state === 'replaced'
                              ? '다른 탭이나 기기에서 대기실을 열어 이 화면은 연결을 멈췄어요.'
                              : state === 'busy'
                                ? '다른 탭에서 대기실을 여러 개 열고 있어요. 안 쓰는 탭을 닫고 다시 시도해 주세요.'
                                : '대기실에 연결하지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.'}
                    </p>
                    <div className="flex justify-end gap-8">
                        {state === 'denied' ? (
                            <button
                                type="button"
                                onClick={onHome}
                                className="bg-gray-7 text-body2-semibold min-h-44 rounded-full px-20 text-white">
                                홈으로 가기
                            </button>
                        ) : (
                            <>
                                <button
                                    type="button"
                                    onClick={onLeave}
                                    className="text-body2-semibold text-gray-6 min-h-44 rounded-full px-16">
                                    나가기
                                </button>
                                <button
                                    type="button"
                                    onClick={onRetry}
                                    className="bg-gray-7 text-body2-semibold min-h-44 rounded-full px-20 text-white">
                                    {state === 'replaced'
                                        ? '여기서 계속하기'
                                        : '다시 시도'}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
