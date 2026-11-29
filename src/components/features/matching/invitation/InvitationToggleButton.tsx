import { useState } from 'react'
import { HungryIcon, NotHungryIcon } from '@/assets/icons'
import { ActionToast } from '@/components'
import { useMyMealStatus, useUpdateMealStatus } from '@/query/mealStatusQuery'

export function InvitationToggleButton() {
    const [toast, setToast] = useState<string | null>(null)
    const { data } = useMyMealStatus()
    const { mutate, isPending } = useUpdateMealStatus(() =>
        setToast('식사 상태를 바꾸지 못했어요. 다시 시도해 주세요.')
    )
    // 켜짐 = 배고파요(FASTING), 꺼짐 = 배불러요(FED). 기록이 없으면 Spring은 FASTING을 준다.
    const isOn = data ? data.data.status === 'FASTING' : false

    const handleToggle = () => {
        if (!data || isPending) return
        mutate(isOn ? 'ATE_NOW' : 'SET_OFF')
    }

    return (
        <div className="flex w-full items-center justify-between">
            <span className="text-title2-bold text-gray-7">식사 상태</span>
            <div className="flex items-center gap-8">
                {/* 토글만으로는 켜짐이 무슨 뜻인지 몰라서 지금 상태를 글자로 함께 보여 준다. 친구 목록 칩과 같은 말 */}
                <span
                    aria-hidden="true"
                    className={`text-body2-medium ${isOn ? 'text-primary-700' : 'text-gray-6'}`}>
                    {data ? (isOn ? '배고파' : '안배고파') : ''}
                </span>
                <button
                    type="button"
                    role="switch"
                    aria-checked={isOn}
                    aria-label="배고파"
                    title={
                        isOn
                            ? '눌러서 안배고파로 바꾸기'
                            : '눌러서 배고파로 바꾸기'
                    }
                    disabled={!data}
                    className={`rounded-20 relative flex h-32 w-60 cursor-pointer items-center p-3 transition-all duration-200 before:absolute before:inset-x-0 before:-inset-y-6 before:content-[''] ${
                        isOn ? 'bg-primary-500' : 'bg-gray-3'
                    }`}
                    onClick={handleToggle}>
                    <div
                        className={`shadow-drop-1 h-25 w-25 rounded-full bg-white transition-transform duration-200 ${
                            isOn ? 'translate-x-28' : 'translate-x-0'
                        }`}>
                        <div className="size-25">
                            {isOn ? (
                                <HungryIcon className="size-25" />
                            ) : (
                                <NotHungryIcon className="size-25" />
                            )}
                        </div>
                    </div>
                </button>
            </div>
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
