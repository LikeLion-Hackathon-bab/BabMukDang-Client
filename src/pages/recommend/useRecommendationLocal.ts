import { useEffect, useRef, useState } from 'react'
import type { MenuRecommendationDetail } from '@/apis/recommendation'
import {
    emptyLocal,
    localFromDetail,
    patchLocal,
    type LocalState
} from '@/lib/menuRecommendLocal'

// 지금 추천(recId)에서 화면에서만 바꾼 값(숨김·고름·평가). 추천이 바뀌면 비운다.
export function useRecommendationLocal(
    recId: number | undefined,
    detail: MenuRecommendationDetail | undefined
) {
    const [localState, setLocalState] = useState<LocalState>(emptyLocal(recId))
    const local = localState.id === recId ? localState : emptyLocal(recId)
    // 늦게 온 응답이 '다시 추천'으로 바뀐 화면을 덮지 않게 현재 id 를 같이 본다.
    const currentId = useRef(recId)
    currentId.current = recId
    const isCurrent = (id: number | undefined) => id === currentId.current
    const updateLocalFor = (
        id: number | undefined,
        fn: (prev: LocalState) => Partial<LocalState>,
        byUser = false
    ) =>
        setLocalState(prev =>
            patchLocal(prev, id, currentId.current, fn, byUser)
        )

    // 10분 안 같은 조건이면 서버가 앞 결과를 다시 준다. 그때는 이미 고른 것·숨긴 것을 받아 온다.
    useEffect(() => {
        if (!detail || detail.recommendationId !== recId) return
        // 상세가 늦게 오면 그사이 사용자가 바꾼 것을 지우지 않는다.
        setLocalState(prev => localFromDetail(prev, detail, recId))
    }, [detail, recId])

    return { local, updateLocalFor, isCurrent }
}
