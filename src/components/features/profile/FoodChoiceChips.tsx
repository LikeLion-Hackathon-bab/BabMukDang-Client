import { useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Check, Plus, X } from 'lucide-react'
import { cn } from '@/lib/utils'

// 내 정보 수정의 음식 취향 칩. 온보딩과 같은 선택지를 눌러서 고르고 다시 누르면 뺀다.
// 칩은 테두리 상자 없이 바로 줄지어 놓는다(상자 안에 칩, 그 아래 입력칸까지 세 겹이면 어수선하다).
// 좋아하는 음식은 주황, 못 먹는 음식·알레르기는 진회색으로 채워 뜻을 나누고, 색만으로 구분하지 않게 체크를 붙인다.
// extra 는 선택지에 없는 값(직접 입력 등)이다. 고른 칩 모양 + x 로 보여 주고 누르면 지운다.
// onAdd 를 주면 줄 끝에 '직접 추가' 칩이 생기고, 누르면 칩 줄 아래에 입력칸이 열린다.
export function FoodChoiceChips({
    legendId,
    options,
    selected,
    extra = [],
    onToggle,
    variant,
    add
}: {
    /** 칸 제목 요소 id. 그룹 이름으로 읽힌다. */
    legendId: string
    options: { code: string; label: string }[]
    /** 고른 라벨 */
    selected: string[]
    extra?: string[]
    onToggle: (label: string) => void
    variant: 'good' | 'bad'
    add?: {
        /** 칸 이름(예: 좋아하는 음식). '… 직접 추가' 버튼, '… 직접 입력' 칸 이름이 된다. */
        name: string
        placeholder: string
        onAdd: (label: string) => void | Promise<void>
        /** 직접 추가 한도에 닿았을 때 */
        limitReached?: boolean
        limitMessage?: string
    }
}) {
    const [open, setOpen] = useState(false)
    const [text, setText] = useState('')
    const inputRef = useRef<HTMLInputElement>(null)
    const addChipRef = useRef<HTMLButtonElement>(null)
    // 알레르기는 동의 창을 기다린다. 그동안 다시 보내면 앞 요청이 '동의 안 함'으로 끝난다.
    const busy = useRef(false)
    const limitId = useId()

    const on =
        variant === 'good'
            ? 'border-primary-500 bg-primary-100 text-primary-800'
            : 'border-gray-7 bg-gray-7 text-white'
    const chip = (label: string, isOn: boolean, removable = false) => (
        <button
            type="button"
            key={label}
            aria-pressed={removable ? undefined : isOn}
            aria-label={removable ? `${label} 지우기` : undefined}
            onClick={() => onToggle(label)}
            className={cn(
                // 보이는 높이 36px, 글자 14px. 고를 때 굵기를 바꾸지 않는다(칩 폭이 변해 줄이 다시 감긴다).
                // 누르는 영역은 테두리 바깥 위아래로 4px씩 넓혀 44px(줄 간격 8px 의 절반이라 이웃 칩과 겹치지 않는다).
                // ::before 는 테두리 안쪽 기준이라 테두리 1px 를 더해 -5 로 둔다. -4 일 때는 42px 이었다(C-FU6)
                'text-body2-medium relative flex h-36 items-center gap-4 rounded-full border px-14 before:absolute before:-inset-x-1 before:-inset-y-5 before:content-[""]',
                isOn ? on : 'border-gray-2 text-gray-6 bg-white'
            )}>
            {isOn && !removable && (
                <Check
                    aria-hidden
                    className="size-14 shrink-0"
                    strokeWidth={2.5}
                />
            )}
            <span className="break-keep">{label}</span>
            {removable && (
                <X
                    aria-hidden
                    className="size-14 shrink-0"
                    strokeWidth={2.5}
                />
            )}
        </button>
    )

    const close = () => {
        setText('')
        setOpen(false)
        // 닫힌 뒤 포커스를 '직접 추가' 칩으로 돌린다(한도에 닿아도 aria-disabled 라 포커스는 받는다)
        setTimeout(() => addChipRef.current?.focus(), 0)
    }
    const openInput = () => {
        // iOS 사파리는 누른 그 순간에 포커스해야 키보드를 올린다. 그래서 바로 그려 놓고 바로 포커스한다.
        flushSync(() => setOpen(true))
        inputRef.current?.focus()
    }
    const submit = async () => {
        const label = text.trim().slice(0, 20)
        if (!add || !label || busy.current) return
        busy.current = true
        setText('')
        try {
            await add.onAdd(label)
        } finally {
            busy.current = false
        }
        inputRef.current?.focus()
        inputRef.current?.scrollIntoView({ block: 'nearest' })
    }

    return (
        <div className="flex w-full flex-col gap-8">
            <div
                role="group"
                aria-labelledby={legendId}
                className="flex flex-wrap gap-8">
                {options.map(o => chip(o.label, selected.includes(o.label)))}
                {extra.map(label => chip(label, true, true))}
                {add && !open && (
                    <button
                        ref={addChipRef}
                        type="button"
                        aria-disabled={add.limitReached || undefined}
                        aria-describedby={
                            add.limitReached && add.limitMessage
                                ? limitId
                                : undefined
                        }
                        aria-label={`${add.name} 직접 추가`}
                        onClick={() => {
                            if (!add.limitReached) openInput()
                        }}
                        className={cn(
                            'text-body2-medium relative flex h-36 items-center gap-4 rounded-full border border-dashed bg-white px-14 before:absolute before:-inset-x-1 before:-inset-y-5 before:content-[""]',
                            add.limitReached
                                ? 'border-gray-3 text-gray-3 cursor-not-allowed'
                                : 'border-gray-3 text-gray-6'
                        )}>
                        <Plus
                            aria-hidden
                            className="size-14 shrink-0"
                            strokeWidth={2.5}
                        />
                        직접 추가
                    </button>
                )}
            </div>
            {add && open && (
                <div className="rounded-12 border-gray-2 focus-within:border-primary-main focus-within:ring-primary-main flex h-44 w-full min-w-0 items-center border bg-white pr-4 pl-16 focus-within:ring-1">
                    <input
                        ref={inputRef}
                        type="text"
                        value={text}
                        maxLength={20}
                        placeholder={add.placeholder}
                        aria-label={`${add.name} 직접 입력`}
                        enterKeyHint="done"
                        className="text-body1-medium text-gray-8 placeholder:text-gray-4 min-w-0 flex-1 bg-transparent !outline-none"
                        onChange={e => setText(e.target.value)}
                        onKeyDown={e => {
                            // 한글 조합 중 Enter(사파리는 keyCode 229)는 글자 확정이라 넘긴다
                            if (e.nativeEvent.isComposing || e.keyCode === 229)
                                return
                            if (e.key === 'Enter') {
                                e.preventDefault()
                                void submit()
                            } else if (e.key === 'Escape') {
                                e.preventDefault()
                                close()
                            }
                        }}
                        onBlur={e => {
                            // 빈 채로 칸을 벗어나면 닫는다(포커스는 옮겨 간 곳에 그대로 둔다).
                            // '추가'·'닫기' 버튼으로 옮겨 가는 것은 닫지 않는다.
                            // 알레르기 동의 창이 포커스를 가져가는 동안에도 열어 둔다.
                            if (
                                !busy.current &&
                                !text.trim() &&
                                !e.currentTarget.parentElement?.contains(
                                    e.relatedTarget as Node | null
                                )
                            ) {
                                setText('')
                                setOpen(false)
                            }
                        }}
                    />
                    <button
                        type="button"
                        disabled={!text.trim()}
                        aria-label={`${add.name} 추가`}
                        onClick={() => void submit()}
                        className={cn(
                            'text-body2-semibold flex size-44 shrink-0 items-center justify-center',
                            text.trim() ? 'text-primary-700' : 'text-gray-3'
                        )}>
                        추가
                    </button>
                    {/* 모바일 키보드에는 Esc 가 없어 글자가 남은 칸을 닫을 길이 필요하다 */}
                    <button
                        type="button"
                        aria-label={`${add.name} 입력 닫기`}
                        onClick={close}
                        className="text-gray-4 flex size-44 shrink-0 items-center justify-center">
                        <X
                            aria-hidden
                            className="size-16"
                            strokeWidth={2}
                        />
                    </button>
                </div>
            )}
            {add?.limitReached && add.limitMessage && (
                <p
                    id={limitId}
                    className="text-caption-medium text-gray-5">
                    {add.limitMessage}
                </p>
            )}
        </div>
    )
}
