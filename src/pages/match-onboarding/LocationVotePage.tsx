import { LocationVoteItem } from '@/components'
import { useSocket } from '@/contexts/SocketContext'
import { myVotedCandidate, voteCount } from '@/lib/voteState'
import { useAuthStore } from '@/store'
import { useEffect, useRef, useState } from 'react'

type VoteState = Record<string, unknown>

export function LocationVotePage() {
    const { initialState, socket } = useSocket()
    const myId = useAuthStore(s => s.userId)
    const [locationCandidates, setLocationCandidates] = useState<any[]>([])
    const [selectedLocation, setSelectedLocation] = useState<any>(null)
    // 후보별 표. 새 Socket 은 id 배열(또는 표 수), 옛 Socket 은 Set 이 {} 로 온다(lib/voteState)
    const [voteState, setVoteState] = useState<VoteState | null>(null)
    // 방금 누른 후보. 서버가 이 표를 반영한 갱신을 보낼 때까지는 늦게 온 이전 갱신이 선택을 되돌리지 않게 한다(#66 리뷰 minor)
    const pendingRef = useRef<string | null>(null)
    // 서버가 마지막으로 확인해 준 내 표(없으면 null). 표가 거절된 뒤 화면을 서버 값으로 되돌릴 때 쓴다
    const confirmedRef = useRef<string | null>(null)
    const applyVoteState = (
        next: VoteState | undefined,
        fromStageState = false
    ) => {
        if (!next || typeof next !== 'object') {
            // 지금 Socket 은 장소 투표 initial-state 에 voteState 를 넣지 않는다(votes 가 [{},{}]).
            // 거절 뒤 이 상태가 오면 마지막으로 확인한 내 표로 되돌린다
            if (fromStageState) setSelectedLocation(confirmedRef.current)
            return
        }
        setVoteState(next)
        // 새로고침·재접속 뒤에도 내가 고른 후보를 다시 표시한다
        const mine = myVotedCandidate(next, myId)
        // 투표한 사람 id 배열이 하나라도 있어야 내 표가 없음(null)도 믿을 수 있다. 옛 모양 {}·표 수만으로는 모른다
        const known = Object.values(next).some(Array.isArray)
        if (known) confirmedRef.current = mine
        if (fromStageState) {
            // 현재 단계 상태는 서버 기준이다. 내 표가 없으면 선택도 지운다
            setSelectedLocation(known ? mine : confirmedRef.current)
            return
        }
        if (pendingRef.current !== null) {
            if (mine !== pendingRef.current) return
            pendingRef.current = null
        }
        if (mine) setSelectedLocation(mine)
    }
    useEffect(() => {
        if (initialState && initialState.stage === 'location-vote') {
            // 현재 단계 상태는 서버 기준이다(잠금 거부 뒤 되돌림 포함). 기다리던 내 표는 버린다
            pendingRef.current = null
            setLocationCandidates(initialState.initialState.candidates)
            applyVoteState(
                (initialState.initialState as { voteState?: VoteState })
                    .voteState,
                true
            )
        }
    }, [initialState])
    useEffect(() => {
        if (!socket) return
        const onVoteUpdated = (data?: { voteState?: VoteState }) =>
            applyVoteState(data?.voteState)
        socket.on('location-vote-updated', onVoteUpdated)
        return () => {
            socket.off('location-vote-updated', onVoteUpdated)
        }
    }, [socket, myId])
    // 새 모양(배열·숫자)이 하나라도 오면 표가 없는 후보는 0표, 옛 모양({})뿐이면 표시하지 않는다
    const newShape =
        voteState !== null &&
        Object.values(voteState).some(v => voteCount(v) !== undefined)
    const displayCount = (id: string) =>
        newShape ? (voteCount(voteState?.[id]) ?? 0) : undefined
    const handleLocationSelect = (id: string) => {
        setSelectedLocation(id)
        pendingRef.current = id
        socket?.emit('vote-location', {
            candidateId: id
        })
    }
    return (
        <>
            <div className="mt-20 flex flex-col gap-13">
                {locationCandidates.map(location => (
                    <LocationVoteItem
                        key={location.id}
                        location={location}
                        handleLocationSelect={handleLocationSelect}
                        isSelected={selectedLocation === location.id}
                        voteCount={displayCount(location.id)}
                    />
                ))}
            </div>
        </>
    )
}
