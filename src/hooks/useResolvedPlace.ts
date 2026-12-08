import { useEffect, useMemo, useState } from 'react'

import { useKakaoMap } from './useKakaoMap'
import {
    refKey,
    sharedPlaceResolver,
    type PlaceRef,
    type PlaceResolver,
    type ResolvedPlace
} from '@/lib/placeRef'

export type ResolveStatus = 'idle' | 'loading' | 'found' | 'missing' | 'error'

/** 지도 SDK 가 준비되면 해석기를 준다(C-KP1) */
export function usePlaceResolver(): {
    resolver: PlaceResolver | null
    error: boolean
} {
    const { kakao, error } = useKakaoMap()
    const resolver = useMemo(
        () => (kakao?.maps?.services ? sharedPlaceResolver(kakao) : null),
        [kakao]
    )
    return { resolver, error: !!error }
}

/**
 * 장소 참조를 카카오에서 다시 찾는다. 못 찾는 것은 흔한 일이라(가게 이전·폐업·이름 변경)
 * missing 으로 알리고, 화면은 저장된 글자와 카카오맵 링크를 먼저 보인다.
 */
export function useResolvedPlace(ref: PlaceRef | null | undefined): {
    status: ResolveStatus
    place?: ResolvedPlace
} {
    const { resolver, error } = usePlaceResolver()
    const key = ref ? refKey(ref) : ''
    const [state, setState] = useState<{
        key: string
        status: ResolveStatus
        place?: ResolvedPlace
    }>({ key: '', status: 'idle' })
    useEffect(() => {
        if (!key) return
        if (!resolver) return
        let active = true
        setState({ key, status: 'loading' })
        resolver
            .resolve(JSON.parse(key) as PlaceRef)
            .then(place => {
                if (active)
                    setState({
                        key,
                        status: place ? 'found' : 'missing',
                        place
                    })
            })
            .catch(() => {
                if (active) setState({ key, status: 'error' })
            })
        return () => {
            active = false
        }
    }, [key, resolver])
    if (!key) return { status: 'idle' }
    if (error) return { status: 'error' }
    if (state.key !== key) return { status: 'loading' }
    return { status: state.status, place: state.place }
}

/** 여러 참조를 한 번에. 결과는 같은 순서(못 찾았거나 아직이면 undefined) */
export function useResolvedPlaces(
    refs: (PlaceRef | null | undefined)[]
): (ResolvedPlace | undefined)[] {
    const { resolver } = usePlaceResolver()
    const keys = refs.map(r => (r ? refKey(r) : ''))
    const joined = keys.join('\n')
    const [found, setFound] = useState<
        Record<string, ResolvedPlace | undefined>
    >({})
    useEffect(() => {
        if (!resolver) return
        let active = true
        for (const key of new Set(joined.split('\n'))) {
            if (!key) continue
            resolver
                .resolve(JSON.parse(key) as PlaceRef)
                .then(place => {
                    if (active && place)
                        setFound(prev =>
                            prev[key] === place
                                ? prev
                                : { ...prev, [key]: place }
                        )
                })
                .catch(() => undefined)
        }
        return () => {
            active = false
        }
    }, [joined, resolver])
    return keys.map(k => (k ? found[k] : undefined))
}
