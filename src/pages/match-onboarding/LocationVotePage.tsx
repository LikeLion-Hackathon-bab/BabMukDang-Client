import { LocationVoteItem } from '@/components'
import { useSocket } from '@/contexts/SocketContext'
import { myVotedCandidate, voteCount } from '@/lib/voteState'
import { useAuthStore } from '@/store'
import { useEffect, useState } from 'react'

type VoteState = Record<string, unknown>

export function LocationVotePage() {
    const { initialState, socket } = useSocket()
    const myId = useAuthStore(s => s.userId)
    const [locationCandidates, setLocationCandidates] = useState<any[]>([])
    const [selectedLocation, setSelectedLocation] = useState<any>(null)
    // 후보별 표. 새 Socket 은 id 배열(또는 표 수), 옛 Socket 은 Set 이 {} 로 온다(lib/voteState)
    const [voteState, setVoteState] = useState<VoteState | null>(null)
    const applyVoteState = (next: VoteState | undefined) => {
        if (!next || typeof next !== 'object') return
        setVoteState(next)
        // 새로고침·재접속 뒤에도 내가 고른 후보를 다시 표시한다
        const mine = myVotedCandidate(next, myId)
        if (mine) setSelectedLocation(mine)
    }
    useEffect(() => {
        if (initialState && initialState.stage === 'location-vote') {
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
