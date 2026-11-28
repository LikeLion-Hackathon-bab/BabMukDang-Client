import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { CardChoice, NextButton } from '@/components'
import { PREFER_OPTIONS } from '@/apis/foodCodes'
import { useRegisterStore } from '@/store/registerStore'

export function PreferMenuPage() {
    const navigate = useNavigate()
    const draft = useRegisterStore()
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(draft.likedCodes)
    )

    const toggle = (key: string) => {
        setSelectedKeys(prev => {
            const next = new Set(prev)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
        })
    }

    return (
        <div className="flex h-full w-full flex-col justify-between">
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-gray-8">
                    좋아하는 메뉴와 테마를 골라주세요.
                </h1>
                <p className="text-caption-medium text-gray-5">
                    중복 선택 가능해요.
                    <br />더 추가하고 싶은 메뉴가 있다면 텍스트로 입력해주세요.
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
                    navigate('/allergic-menu')
                }}
            />
        </div>
    )
}
