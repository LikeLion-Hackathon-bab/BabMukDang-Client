import { useEffect, useState } from 'react'

// 화면을 열어 둔 채로도 남은 시간·마감 상태가 바뀌도록 주기적으로 현재 시각을 갱신한다(14번 A6, F36).
// 탭이 다시 보일 때도 바로 갱신한다.
export function useNow(intervalMs = 60_000) {
    const [now, setNow] = useState(() => Date.now())
    useEffect(() => {
        const tick = () => setNow(Date.now())
        const id = window.setInterval(tick, intervalMs)
        const onVisible = () => {
            if (document.visibilityState === 'visible') tick()
        }
        document.addEventListener('visibilitychange', onVisible)
        return () => {
            window.clearInterval(id)
            document.removeEventListener('visibilitychange', onVisible)
        }
    }, [intervalMs])
    return now
}
