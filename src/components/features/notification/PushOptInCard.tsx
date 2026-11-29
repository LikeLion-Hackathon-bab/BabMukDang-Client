import { useState } from 'react'

import { firebasePushSettingsFromEnv } from '@/lib/firebaseEnv'
import { enableWebPushFromUserGesture } from '@/lib/webPushOptIn'
import { hasRegisteredPushToken } from '@/apis/push'

const configured = firebasePushSettingsFromEnv(import.meta.env) !== null

type PushState = 'hidden' | 'offer' | 'on' | 'blocked'

function currentState(): PushState {
    if (!configured) return 'hidden'
    if (typeof window === 'undefined' || !('Notification' in window))
        return 'hidden'
    if (!('serviceWorker' in navigator)) return 'hidden'
    const permission = Notification.permission
    if (permission === 'denied') return 'hidden'
    if (permission === 'granted' && hasRegisteredPushToken()) return 'hidden'
    return 'offer'
}

// 알림 화면의 '푸시 알림 받기'(F87). 권한은 이 버튼을 눌렀을 때만 묻는다.
// 설정(VITE_FIREBASE_*)이 없거나, 지원하지 않거나, 이미 켰거나 막았으면 보이지 않는다.
export function PushOptInCard() {
    const [state, setState] = useState<PushState>(currentState)
    const [pending, setPending] = useState(false)
    const [failed, setFailed] = useState(false)
    if (state === 'hidden') return null
    const onClick = async () => {
        if (pending) return
        setPending(true)
        setFailed(false)
        await enableWebPushFromUserGesture()
        setPending(false)
        const permission =
            'Notification' in window ? Notification.permission : 'denied'
        if (permission === 'granted' && hasRegisteredPushToken()) setState('on')
        else if (permission === 'denied') setState('blocked')
        // 권한은 받았는데 토큰 등록이 실패했으면 버튼만 다시 나와서 눌린 줄 몰랐다(CE-33).
        else if (permission === 'granted') setFailed(true)
    }
    return (
        <section
            aria-label="푸시 알림 설정"
            className="rounded-12 mx-20 mt-12 flex flex-col gap-8 bg-white p-16">
            {state === 'offer' && (
                <>
                    <p className="text-body2-medium text-gray-7 break-keep">
                        앱을 닫아도 초대·매칭 소식을 받아 보세요.
                    </p>
                    <button
                        type="button"
                        disabled={pending}
                        onClick={onClick}
                        className="rounded-12 text-body2-semibold min-h-44 bg-black px-16 text-white disabled:opacity-60">
                        {pending ? '설정하는 중…' : '푸시 알림 받기'}
                    </button>
                    {failed && (
                        <p
                            role="alert"
                            className="text-caption-medium text-gray-6">
                            푸시 알림을 켜지 못했어요. 잠시 후 다시 시도해
                            주세요.
                        </p>
                    )}
                </>
            )}
            {state === 'on' && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-7">
                    푸시 알림을 켰어요.
                </p>
            )}
            {state === 'blocked' && (
                <p
                    role="status"
                    className="text-body2-medium text-gray-7 break-keep">
                    알림이 꺼져 있어요. 브라우저 설정에서 밥먹댕 알림을 허용해
                    주세요.
                </p>
            )}
        </section>
    )
}
