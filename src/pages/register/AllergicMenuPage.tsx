import {
    ActionToast,
    CardChoice,
    CustomFoodInput,
    NextButton
} from '@/components'
import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { ALLERGY_OPTIONS, ALL_FOOD_OPTIONS } from '@/apis/foodCodes'
import { useRegisterStore } from '@/store/registerStore'
import { useSubmitOnboarding } from '@/query/registerQuery'
import {
    clearPendingReferralCode,
    readPendingReferralCode,
    redeemReferral
} from '@/apis/referral'
import { redeemErrorMessage } from '@/query/referralQuery'
import { isUploadFileError } from '@/apis/upload'

const CUSTOM_ALLERGY_MAX = 50

export function AllergicMenuPage() {
    const navigate = useNavigate()
    const draft = useRegisterStore()
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(draft.cantEatCodes)
    )
    const [custom, setCustom] = useState<string[]>(draft.customCantEatLabels)
    const [toast, setToast] = useState<string | null>(null)
    const { mutate: submit, isPending } = useSubmitOnboarding(
        async ({ prefsSkipped }) => {
            draft.reset()
            // 초대 링크(/invite?code=)로 들어왔으면 가입을 마친 지금 코드를 등록한다.
            const pending = readPendingReferralCode()
            let referral: string | undefined
            if (pending) {
                try {
                    await redeemReferral(pending)
                    referral = '초대 코드를 등록했어요.'
                } catch (e) {
                    referral = redeemErrorMessage(e)
                }
                clearPendingReferralCode()
            }
            navigate('/finish-register', { state: { prefsSkipped, referral } })
        },
        e =>
            setToast(
                isUploadFileError(e)
                    ? e.message
                    : '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
            )
    )

    const toggle = (key: string) => {
        setSelectedKeys(prev => {
            const next = new Set(prev)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
        })
    }

    // 직접 입력이 선택지 라벨과 같으면 그 카드를 선택한다.
    const addCustom = (label: string) => {
        const option = ALLERGY_OPTIONS.find(o => o.label === label)
        if (option) {
            setSelectedKeys(prev => new Set(prev).add(option.code))
            return
        }
        setCustom(prev => {
            if (prev.includes(label)) return prev
            // Spring customAllergyLabels 최대 50개(F07)
            if (prev.length >= CUSTOM_ALLERGY_MAX) {
                setToast(
                    `직접 입력은 ${CUSTOM_ALLERGY_MAX}개까지 할 수 있어요.`
                )
                return prev
            }
            return [...prev, label]
        })
    }

    const onNext = () => {
        if (isPending) return
        if (!draft.userName) {
            // 새로고침 등으로 앞 단계 입력이 사라졌다.
            navigate('/onboarding')
            return
        }
        const picked = ALLERGY_OPTIONS.filter(o => selectedKeys.has(o.code))
        draft.setCantEat(
            picked.map(o => o.code),
            custom
        )
        const likedCodes = draft.likedCodes.filter(code =>
            ALL_FOOD_OPTIONS.some(o => o.code === code)
        )
        submit({
            userName: draft.userName,
            file: draft.file,
            likedCodes,
            dislikedCodes: picked
                .filter(o => o.kind === 'dislike')
                .map(o => o.code),
            allergyCodes: picked
                .filter(o => o.kind === 'allergy')
                .map(o => o.code),
            customLikedLabels: draft.customLikedLabels,
            customDislikedLabels: [],
            customAllergyLabels: custom
        })
    }

    return (
        <div className="flex h-full w-full flex-col justify-between gap-20 pb-100">
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-gray-8">
                    알레르기나 못먹는 음식이 있다면 <br />
                    골라주세요.
                </h1>
                <p className="text-caption-medium text-gray-5">
                    개수 상관 없이 눌러주세요. <br />더 추가하고 싶은 음식이
                    있다면 텍스트로 입력해주세요.
                </p>
            </div>

            <div className="grid grid-cols-3 justify-items-center gap-12">
                {ALLERGY_OPTIONS.map(option => (
                    <CardChoice
                        key={option.code}
                        label={option.label}
                        selected={selectedKeys.has(option.code)}
                        onToggle={() => toggle(option.code)}
                    />
                ))}
            </div>
            <CustomFoodInput
                placeholder="알레르기 반응 음식 더 입력하기"
                values={custom}
                onAdd={addCustom}
                onRemove={label =>
                    setCustom(prev => prev.filter(v => v !== label))
                }
            />
            <NextButton
                onClick={onNext}
                className={isPending ? 'opacity-60' : undefined}
            />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
