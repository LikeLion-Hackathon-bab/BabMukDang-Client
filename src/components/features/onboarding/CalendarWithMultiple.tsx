import * as React from 'react'

import { Calendar } from '@/components/ui/calendar'
import { kstParts } from '@/lib/serverTime'
import { useAuthStore } from '@/store'

type Props = {
    serverDateSelections?: { userId: string; dates: string[] }[]
    onSelectDates?: (dates: string[]) => void
}

export function CalendarWithMultiple({
    serverDateSelections,
    onSelectDates
}: Props) {
    const myId = useAuthStore(state => state.userId)
    const [selectedDates, setSelectedDates] = React.useState<
        Date[] | undefined
    >([])
    const [month, setMonth] = React.useState<Date | undefined>(undefined)
    // 사용자가 직접 고르기 전까지는 서버에 남은 내 선택으로 맞춘다.
    // 재선택(공통 시간 없음)으로 돌아왔을 때 화면 0개·서버 유지가 어긋나지 않게 한다(17번 N7).
    const touchedRef = React.useRef(false)

    const mine = React.useCallback(
        (userId: string) => myId != null && String(userId) === String(myId),
        [myId]
    )

    // 다른 사람이 고른 날(내 선택과 다른 색, 17번 N6)
    const serverDates = React.useMemo(() => {
        const set = new Set<string>()
        serverDateSelections
            ?.filter(({ userId }) => !mine(userId))
            .forEach(({ dates }) => dates.forEach(d => set.add(d)))
        return Array.from(set)
            .map(toLocalDate)
            .filter((d): d is Date => !!d)
    }, [serverDateSelections, mine])

    React.useEffect(() => {
        if (touchedRef.current) return
        const own = serverDateSelections?.find(({ userId }) => mine(userId))
        if (!own) return
        const dates = own.dates
            .map(toLocalDate)
            .filter((d): d is Date => !!d)
            .sort((a, b) => a.getTime() - b.getTime())
        setSelectedDates(dates)
        if (dates[0])
            setMonth(new Date(dates[0].getFullYear(), dates[0].getMonth(), 1))
    }, [serverDateSelections, mine])

    // 지난 날짜는 고를 수 없다. 오늘(한국 날짜)부터 가능. 달력 칸은 브라우저 지역 날짜이므로
    // 한국 연·월·일로 지역 Date를 만든다(UTC 브라우저에서도 같은 날짜가 막힌다).
    const todayKst = React.useMemo(() => {
        const { year, month, day } = kstParts(new Date())
        return new Date(year, month - 1, day)
    }, [])

    return (
        <div className="flex flex-col gap-8">
            <Calendar
                mode="multiple"
                selected={selectedDates}
                month={month}
                onMonthChange={setMonth}
                disabled={{ before: todayKst }}
                modifiers={{ server: serverDates }}
                // 시안처럼 월요일부터 시작
                weekStartsOn={1}
                // 머리글은 시안처럼 '8월'만. 올해가 아닌 달만 '2027년 1월'로 연도를 붙인다.
                // 브라우저 언어와 상관없이 같은 모양(17번 N5). 달력 표 이름(aria-label)에는 연도가 그대로 있다.
                formatters={{
                    formatCaption: (date: Date) =>
                        date.getFullYear() === todayKst.getFullYear()
                            ? `${date.getMonth() + 1}월`
                            : `${date.getFullYear()}년 ${date.getMonth() + 1}월`
                }}
                onSelect={dates => {
                    touchedRef.current = true
                    setSelectedDates(dates)
                    const formatted = (dates || []).map(d => {
                        const yy = String(d.getFullYear() % 100).padStart(
                            2,
                            '0'
                        )
                        const mm = String(d.getMonth() + 1).padStart(2, '0')
                        const dd = String(d.getDate()).padStart(2, '0')
                        return `${yy}. ${mm}. ${dd}`
                    })
                    onSelectDates?.(formatted)
                }}
                buttonVariant="ghost"
            />
            <ul
                aria-label="달력 색 안내"
                className="text-caption-medium text-gray-6 flex flex-row justify-end gap-12 px-4">
                <li className="flex items-center gap-4">
                    <span
                        aria-hidden="true"
                        className="bg-primary-700 size-10 rounded-full"
                    />
                    내가 고른 날
                </li>
                <li className="flex items-center gap-4">
                    <span
                        aria-hidden="true"
                        className="bg-primary-100 ring-primary-main relative size-10 rounded-full ring-2">
                        <span className="bg-primary-700 absolute top-1/2 left-1/2 size-4 -translate-1/2 rounded-full" />
                    </span>
                    다른 사람이 고른 날
                </li>
            </ul>
        </div>
    )
}

// Socket 날짜 형식 '25. 08. 02'(또는 'YYYY-MM-DD') → 지역 Date(달력 칸 기준)
function toLocalDate(s: string): Date | undefined {
    const short = s.match(/^(\d{2})\.\s*(\d{2})\.\s*(\d{2})$/)
    if (short) {
        const [, yy, mm, dd] = short
        return new Date(2000 + Number(yy), Number(mm) - 1, Number(dd))
    }
    const long = s.match(/^(\d{4})-(\d{2})-(\d{2})/)
    if (long) {
        const [, y, mm, dd] = long
        return new Date(Number(y), Number(mm) - 1, Number(dd))
    }
    return undefined
}
