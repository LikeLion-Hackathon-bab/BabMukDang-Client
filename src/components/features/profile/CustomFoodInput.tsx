import { useRef, useState } from 'react'
import { GoodBadChip } from '@/components/shared/GoodBadChip'
import { DeleteCircleIcon, SearchIcon } from '@/assets/icons'
import { isSubmitEnter } from '@/lib/imeEnter'

// 선택지에 없는 음식을 직접 입력한다(피그마 2139:11793 "알레르기 반응 음식 더 입력하기").
// Enter 또는 추가 버튼으로 칩을 만들고, 칩을 누르면 지운다.
// 모양은 최종 시안 2329:14004(흰 칸·그림자, 지우기·돋보기 아이콘)를 따른다. 돋보기 버튼이 '추가'다.
export function CustomFoodInput({
    placeholder,
    label,
    values,
    onAdd,
    onRemove
}: {
    placeholder: string
    /** 화면 낭독기 이름. 없으면 placeholder 를 쓴다. */
    label?: string
    values: string[]
    onAdd: (label: string) => void
    onRemove: (label: string) => void
}) {
    const [text, setText] = useState('')
    const inputRef = useRef<HTMLInputElement>(null)
    const submit = () => {
        const label = text.trim().slice(0, 20)
        if (!label) return
        onAdd(label)
        setText('')
    }
    return (
        <div className="flex w-full flex-col gap-8">
            {values.length > 0 && (
                <div className="flex flex-wrap gap-6">
                    {values.map(label => (
                        <button
                            type="button"
                            key={label}
                            aria-label={`${label} 지우기`}
                            onClick={() => onRemove(label)}>
                            <GoodBadChip
                                text={`${label} ×`}
                                isGood={false}
                            />
                        </button>
                    ))}
                </div>
            )}
            <div className="shadow-drop-1 flex w-full min-w-0 items-center justify-between gap-8 rounded-full bg-white px-16 py-8">
                <input
                    ref={inputRef}
                    type="text"
                    value={text}
                    maxLength={20}
                    enterKeyHint="done"
                    autoComplete="off"
                    placeholder={placeholder}
                    aria-label={label ?? placeholder}
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 -my-10 min-w-0 flex-1 bg-transparent py-10 focus:outline-none"
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => {
                        // 사파리 확정 Enter(keyCode 229)도 넘긴다(AX-11)
                        if (isSubmitEnter(e)) {
                            e.preventDefault()
                            submit()
                        }
                    }}
                />
                <div className="flex shrink-0 items-center gap-10">
                    {text && (
                        <button
                            type="button"
                            aria-label="입력 지우기"
                            className="relative -my-14 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-5 before:-left-15 before:content-['']"
                            onClick={() => {
                                setText('')
                                inputRef.current?.focus()
                            }}>
                            <DeleteCircleIcon />
                        </button>
                    )}
                    <button
                        type="button"
                        aria-label="추가"
                        className="relative -my-12 flex h-44 w-24 items-center justify-center before:absolute before:inset-y-0 before:-right-16 before:-left-5 before:content-['']"
                        onClick={submit}>
                        <SearchIcon />
                    </button>
                </div>
            </div>
        </div>
    )
}
