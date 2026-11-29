import { CalendarWithMultiple } from '@/components'
import { useSocket } from '@/contexts/SocketContext'

export function DatePage() {
    const { socket, dateSelections, withSeq } = useSocket()
    return (
        <div className="mt-60">
            <CalendarWithMultiple
                serverDateSelections={dateSelections}
                onSelectDates={dates => {
                    socket?.emit('pick-dates', withSeq({ dates }))
                }}
            />
        </div>
    )
}
