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
    const applyVoteState = (next: VoteState | undefined) => {
        if (!next || typeof next !== 'object') return
        setVoteState(next)
        // 새로고침·재접속 뒤에도 내가 고른 후보를 다시 표시한다
        const mine = myVotedCandidate(next, myId)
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
                    .voteState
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
