import * as React from 'react'

import { Calendar } from '@/components/ui/calendar'
import { kstParts } from '@/lib/serverTime'

type Props = {
    serverDateSelections?: { userId: string; dates: string[] }[]
    onSelectDates?: (dates: string[]) => void
}

export function CalendarWithMultiple({
    serverDateSelections,
    onSelectDates
}: Props) {
    const [selectedDates, setSelectedDates] = React.useState<
        Date[] | undefined
    >([])

    // Build server-marked dates (union of all users' dates)
    const serverDateSet = React.useMemo(() => {
        const set = new Set<string>()
        serverDateSelections?.forEach(({ dates }) => {
            dates.forEach(d => set.add(d))
        })
        return set
    }, [serverDateSelections])

    const serverDates = React.useMemo(() => {
        // incoming format example: '25. 08. 02' -> 2025-08-02
        const toDate = (s: string) => {
            const m = s.match(/^(\d{2})\.\s*(\d{2})\.\s*(\d{2})$/)
            if (m) {
                const [_, yy, mm, dd] = m
                const year = 2000 + parseInt(yy, 10)
                const month = parseInt(mm, 10) - 1
                const day = parseInt(dd, 10)
                return new Date(year, month, day)
            }
            // fallback: try Date parse
            const d = new Date(s)
            return isNaN(d.getTime()) ? undefined : d
        }
        return Array.from(serverDateSet)
            .map(toDate)
            .filter((d): d is Date => !!d)
    }, [serverDateSet])

    // 지난 날짜는 고를 수 없다. 오늘(한국 날짜)부터 가능. 달력 칸은 브라우저 지역 날짜이므로
    // 한국 연·월·일로 지역 Date를 만든다(UTC 브라우저에서도 같은 날짜가 막힌다).
    const todayKst = React.useMemo(() => {
        const { year, month, day } = kstParts(new Date())
        return new Date(year, month - 1, day)
    }, [])

    return (
        <Calendar
            mode="multiple"
            selected={selectedDates}
            disabled={{ before: todayKst }}
            modifiers={{ server: serverDates }}
            onSelect={dates => {
                setSelectedDates(dates)
                const formatted = (dates || []).map(d => {
                    const yy = String(d.getFullYear() % 100).padStart(2, '0')
                    const mm = String(d.getMonth() + 1).padStart(2, '0')
                    const dd = String(d.getDate()).padStart(2, '0')
                    return `${yy}. ${mm}. ${dd}`
                })
                onSelectDates?.(formatted)
            }}
            buttonVariant="ghost"
        />
    )
}
