import React, { useEffect, useRef } from 'react'
import { isSubmitEnter } from '@/lib/imeEnter'
import { COLORS } from '@/constants/colors'

export function InvitationCard({
    Graphic,
    bgColor,
    shade = COLORS.primary700,
    isEditing = false,
    from,
    showEditButton = false,
    editText,
    setEditText,
    setIsEditing,
    maxLength,
    editDisabled = false
}: {
    Graphic: React.ReactElement
    bgColor: string
    // 글자 뒤를 진하게 덮는 같은 계열 색. 흰 글자가 4.5:1 이상 되게 고른다(DS-24, DA3-4)
    shade?: string
    isEditing?: boolean
    from: string
    showEditButton?: boolean
    editText?: string
    setEditText?: (text: string) => void
    setIsEditing?: (isEditing: boolean) => void
    maxLength?: number
    // 보내는 중에는 문구를 바꾸지 못하게 한다
    editDisabled?: boolean
}) {
    const inputRef = useRef<HTMLInputElement>(null)
    const handleEnter = (e: React.KeyboardEvent<HTMLInputElement>) => {
        // 조합 중 Enter 에 편집을 끝내면 칸이 사라지며 마지막 글자가 빠진다(AX-11)
        if (isSubmitEnter(e)) {
            setIsEditing?.(false)
        }
    }
    useEffect(() => {
        if (isEditing) {
            inputRef.current?.focus()
        }
    }, [isEditing])
    return (
        <div
            className={`rounded-16 shadow-drop-1 relative isolate flex h-fit flex-col items-center justify-between gap-30 overflow-hidden px-16 pt-53 pb-16 ${bgColor}`}>
            {/* 초대장 심볼 */}
            <div className="flex h-full w-full flex-col items-center gap-8 px-40">
                {
                    // @ts-ignore: allow adding className to unknown element type at runtime
                    (
                        React.cloneElement as unknown as (
                            element: React.ReactElement<any>,
                            props: any
                        ) => React.ReactElement
                    )(Graphic, {
                        className:
                            'size-full max-h-[60vh] max-w-[calc(var(--app-width)*0.6)]'
                    })
                }
            </div>
            {/* 초대장 텍스트 + 수정 버튼. 뒤에 같은 계열의 진한 색을 깔아 밝은 바탕에서도 흰 글자가 읽히게 한다(DS-24) */}
            <div className="relative flex w-full min-w-0 flex-col items-center gap-30">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -inset-x-16 -top-32 -bottom-16 -z-10"
                    style={{
                        backgroundImage: `linear-gradient(to bottom, transparent, ${shade} 32px)`
                    }}
                />
                <div className="flex w-full min-w-0 flex-col items-center gap-8">
                    {isEditing ? (
                        <input
                            ref={inputRef}
                            type="text"
                            aria-label="초대장 메시지"
                            enterKeyHint="done"
                            autoComplete="off"
                            data-focus-ring="light"
                            className="text-title1-bold w-full min-w-0 bg-transparent text-center text-white"
                            value={editText}
                            maxLength={maxLength}
                            onChange={e => setEditText?.(e.target.value)}
                            onKeyDown={handleEnter}
                            onBlur={() => setIsEditing?.(false)}
                        />
                    ) : (
                        <span className="text-title1-bold max-w-full text-center break-words text-white">
                            {editText}
                        </span>
                    )}
                    <span className="text-body2-medium text-white">
                        from. {from}
                    </span>
                </div>
                {showEditButton && (
                    <button
                        type="button"
                        aria-pressed={isEditing}
                        data-focus-ring="light"
                        disabled={editDisabled}
                        className="rounded-5 relative w-full border-1 border-white/70 px-27 py-5 before:absolute before:inset-x-0 before:-inset-y-5 before:content-[''] disabled:opacity-50"
                        onClick={() => setIsEditing?.(!isEditing)}>
                        <span className="text-body2-medium text-white">
                            메시지 문구 수정하기
                        </span>
                    </button>
                )}
            </div>
        </div>
    )
}
