import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { CardChoice, NextButton } from '@/components'
import { PREFER_OPTIONS } from '@/apis/foodCodes'
import { useRegisterStore } from '@/store/registerStore'
import { cn } from '@/lib/utils'
import { REGISTER_SCREEN } from './registerScreen'

export function PreferMenuPage() {
    const navigate = useNavigate()
    const draft = useRegisterStore()
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(draft.likedCodes)
    )

    const toggle = (key: string) => {
        const next = new Set(selectedKeys)
        if (next.has(key)) next.delete(key)
        else next.add(key)
        setSelectedKeys(next)
        // 고르는 즉시 초안에 남긴다. 새로고침해도 고른 카드가 그대로다
        draft.setLikes(
            PREFER_OPTIONS.map(o => o.code).filter(code => next.has(code)),
            draft.customLikedLabels
        )
    }

    return (
        // 시안 2329:13915: 카드는 안내 바로 아래(화면 위쪽)에 둔다. 안내 둘째 줄("텍스트로 입력")은
        // 이 화면에 직접 입력 칸이 없어 넣지 않는다(없는 기능 안내 금지).
        <div className={cn(REGISTER_SCREEN, 'flex flex-col gap-120 bg-white')}>
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-gray-8">
                    좋아하는 메뉴와 테마를 골라주세요.
                </h1>
                <p className="text-caption-medium text-gray-5">
                    중복 선택 가능해요.
                </p>
            </div>

            <div className="grid grid-cols-3 justify-items-center gap-12">
                {PREFER_OPTIONS.map(option => (
                    <CardChoice
                        key={option.code}
                        label={option.label}
                        selected={selectedKeys.has(option.code)}
                        onToggle={() => toggle(option.code)}
                    />
                ))}
            </div>

            <NextButton
                onClick={() => {
                    draft.setLikes(
                        PREFER_OPTIONS.map(o => o.code).filter(code =>
                            selectedKeys.has(code)
                        ),
                        draft.customLikedLabels
                    )
                    navigate('/allergic-menu', { state: { fromStep: true } })
                }}
            />
        </div>
    )
}
