import { Check, X } from 'lucide-react'
import { cn } from '@/lib/utils'

// 내 정보 수정의 음식 취향 칩. 온보딩과 같은 선택지를 눌러서 고르고 다시 누르면 뺀다.
// 시안 2249:10863 의 흰 칸 안 칩 모양(좋아하는 음식 주황, 못 먹는 음식 회색)을 따르되,
// 고르지 않은 선택지도 같은 칸에 보여 준다. 색만으로 구분하지 않게 고른 칩에는 체크를 붙인다.
// extra 는 선택지에 없는 예전 값(직접 입력 등)이다. 고른 칩으로 보여 주고 누르면 지운다.
export function FoodChoiceChips({
    legendId,
    options,
    selected,
    extra = [],
    onToggle,
    variant
}: {
    /** 칸 제목 요소 id. 그룹 이름으로 읽힌다. */
    legendId: string
    options: { code: string; label: string }[]
    /** 고른 라벨 */
    selected: string[]
    extra?: string[]
    onToggle: (label: string) => void
    variant: 'good' | 'bad'
}) {
    const on =
        variant === 'good'
            ? 'border-primary-500 bg-primary-200 text-primary-800'
            : 'border-gray-5 bg-gray-2 text-gray-7'
    const chip = (label: string, isOn: boolean, removable = false) => (
        <button
            type="button"
            key={label}
            aria-pressed={removable ? undefined : isOn}
            aria-label={removable ? `${label} 지우기` : undefined}
            onClick={() => onToggle(label)}
            className={cn(
                // 글자는 시안 칩(10px)보다 한 단계 큰 12px(누르는 칩이라 읽기 쉽게). 보이는 높이 28px, 누르는 영역은 위아래로 넓혀 44px
                'text-caption-medium relative flex h-28 items-center gap-2 rounded-full border px-10 before:absolute before:inset-x-0 before:-inset-y-8 before:content-[""]',
                isOn ? on : 'border-gray-3 text-gray-6 bg-white'
            )}>
            {isOn && !removable && (
                <Check
                    aria-hidden
                    className="size-12 shrink-0"
                    strokeWidth={2.5}
                />
            )}
            <span className="break-keep">{label}</span>
            {removable && (
                <X
                    aria-hidden
                    className="size-12 shrink-0"
                    strokeWidth={2.5}
                />
            )}
        </button>
    )
    return (
        <div
            role="group"
            aria-labelledby={legendId}
            className="rounded-12 border-gray-2 flex flex-wrap gap-x-6 gap-y-10 border bg-white p-12">
            {options.map(o => chip(o.label, selected.includes(o.label)))}
            {extra.map(label => chip(label, true, true))}
        </div>
    )
}
