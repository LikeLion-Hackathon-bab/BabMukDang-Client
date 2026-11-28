import { useState } from 'react'
import { GoodBadChip } from '@/components'

// 선택지에 없는 음식을 직접 입력한다(피그마 2139:11793 "알레르기 반응 음식 더 입력하기").
// Enter 또는 추가 버튼으로 칩을 만들고, 칩을 누르면 지운다.
export function CustomFoodInput({
    placeholder,
    values,
    onAdd,
    onRemove
}: {
    placeholder: string
    values: string[]
    onAdd: (label: string) => void
    onRemove: (label: string) => void
}) {
    const [text, setText] = useState('')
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
                    type="text"
                    value={text}
                    maxLength={20}
                    placeholder={placeholder}
                    aria-label={placeholder}
                    className="text-body1-medium text-gray-7 placeholder:text-gray-3 min-w-0 flex-1 bg-transparent focus:outline-none"
                    onChange={e => setText(e.target.value)}
                    onKeyDown={e => {
                        if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                            e.preventDefault()
                            submit()
                        }
                    }}
                />
                <button
                    type="button"
                    className="text-body2-semibold text-primary-main min-h-44 flex-none"
                    onClick={submit}>
                    추가
                </button>
            </div>
        </div>
    )
}
