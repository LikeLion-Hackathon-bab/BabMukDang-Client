import {
    ActionToast,
    CardChoice,
    CustomFoodInput,
    NextButton
} from '@/components'
import { useNavigate } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { useEffect, useRef, useState } from 'react'
import { ALLERGY_OPTIONS, ALL_FOOD_OPTIONS } from '@/apis/foodCodes'
import { useRegisterStore } from '@/store/registerStore'
import {
    ONBOARDING_STATUS_KEY,
    useSubmitOnboarding
} from '@/query/registerQuery'
import { isAlreadyOnboardedError } from '@/lib/onboardingGuard'
import { useNoticeStore } from '@/store'
import { useQueryClient } from '@tanstack/react-query'
import {
    clearPendingReferralCode,
    readPendingReferralCode,
    redeemReferral
} from '@/apis/referral'
import {
    redeemSuccessMessage,
    signupRedeemErrorMessage
} from '@/query/referralQuery'
import { isUploadFileError } from '@/apis/upload'
import { isDefinitiveReferralError } from '@/lib/referralError'
import { cn } from '@/lib/utils'
import { allergyGroupNotice, allergyGroupOf } from '@/lib/allergyGroup'
import { REGISTER_SCREEN } from './registerScreen'
import { useAllergyConsent } from '@/components/features/terms'
import {
    CUSTOM_ALLERGY_LIMIT_MESSAGE,
    CUSTOM_ALLERGY_MAX,
    preferenceSaveErrorMessage
} from '@/lib/customAllergy'

export function AllergicMenuPage() {
    const navigate = useNavigate()
    const draft = useRegisterStore()
    const [selectedKeys, setSelectedKeys] = useState<Set<string>>(
        () => new Set(draft.cantEatCodes)
    )
    const [custom, setCustom] = useState<string[]>(draft.customCantEatLabels)
    const [toast, setToast] = useState<string | null>(null)
    // 저장을 한 번만 보내기 위한 표시. isPending 은 다음 렌더에야 바뀌어서
    // 같은 순간 두 번 누르면 둘 다 통과한다. ref 는 누르는 즉시 바뀐다.
    const submittingRef = useRef(false)
    // 저장이 끝났으면 완료 화면이 뜰 때까지 버튼을 계속 막는다.
    // 완료 화면 조각을 받는 동안(느린 망) 이 화면이 남아 있고, 그때 draft 는 이미 비어 있다.
    const [saved, setSaved] = useState(false)
    const cache = useQueryClient()
    const showNotice = useNoticeStore(s => s.show)
    // 저장을 마치고 완료 화면이 뜨면(이 화면이 내려가면) 가입을 마친 회원으로 바로 반영한다.
    // 다시 묻지 않아야 완료 화면 뒤 홈에서 가입 화면으로 되돌려 보내지 않고,
    // 뒤로 가기로 가입 단계에 오면 홈으로 보낸다(A-03).
    // 저장이 끝나기 전에 이 화면을 떠났으면(뒤로 가기 등) 내려갈 때 남기지 못하므로 저장이 끝난 때 바로 남긴다.
    const mountedRef = useRef(true)
    useEffect(() => {
        mountedRef.current = true
        return () => {
            mountedRef.current = false
            if (useRegisterStore.getState().completed)
                cache.setQueryData(ONBOARDING_STATUS_KEY, true)
        }
    }, [cache])
    const markDoneIfLeft = () => {
        if (!mountedRef.current) cache.setQueryData(ONBOARDING_STATUS_KEY, true)
    }
    const { mutate: submit, isPending } = useSubmitOnboarding(
        async ({ prefsSkipped }) => {
            setSaved(true)
            draft.complete()
            markDoneIfLeft()
            // 초대 링크(/invite?code=)로 들어왔으면 가입을 마친 지금 코드를 등록한다.
            const pending = readPendingReferralCode()
            let referral: string | undefined
            let keepCode = false
            if (pending) {
                try {
                    await redeemReferral(pending)
                    referral = await redeemSuccessMessage()
                } catch (e) {
                    referral = signupRedeemErrorMessage(e)
                    // 망 오류면 코드를 남겨 내 밥그릇에서 다시 등록해 본다
                    keepCode = !isDefinitiveReferralError(e)
                }
                if (!keepCode) clearPendingReferralCode()
            }
            markDoneIfLeft()
            // replace: 뒤로 가기로 이미 저장한 마지막 입력 화면에 다시 오지 않게 한다.
            navigate('/finish-register', {
                replace: true,
                state: { prefsSkipped, referral }
            })
        },
        e => {
            // 이미 가입을 마친 계정이다(다른 탭·기기에서 먼저 마침). 다시 저장하지 않고 홈으로 보낸다(A-03).
            if (isAlreadyOnboardedError(e)) {
                setSaved(true)
                draft.complete()
                cache.setQueryData(ONBOARDING_STATUS_KEY, true)
                showNotice('이미 가입을 마친 계정이에요. 홈으로 이동했어요.')
                navigate('/', { replace: true })
                // 초대 링크로 들어왔으면 코드를 한 번만 등록해 보고 지운다. 다음 가입 시도에 다시 쓰이지 않게 한다
                const pending = readPendingReferralCode()
                if (pending) {
                    clearPendingReferralCode()
                    redeemReferral(pending)
                        .then(() => redeemSuccessMessage())
                        .then(showNotice, () => {})
                }
                return
            }
            submittingRef.current = false
            // 그사이 약관이 바뀌었거나 동의 기록이 없다. 약관 화면에서 다시 동의받는다(입력은 store 에 남는다).
            if (
                isAxiosError(e) &&
                (e.response?.data as { code?: string } | undefined)?.code ===
                    'REQUIRED_TERMS_NOT_AGREED'
            ) {
                navigate('/onboarding/terms', {
                    replace: true,
                    state: { from: '/allergic-menu' }
                })
                return
            }
            setToast(
                isUploadFileError(e)
                    ? e.message
                    : preferenceSaveErrorMessage(
                          e,
                          '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
                      )
            )
        }
    )

    // 고른 값을 바로 초안에 남긴다. 저장할 때만 남기면 앞 화면에 다녀왔을 때 선택이 사라진다(G1-05).
    // 저장이 끝나면 초안을 비우므로 그 뒤에는 다시 채우지 않는다.
    const { setCantEat } = draft
    useEffect(() => {
        if (saved) return
        setCantEat(
            ALLERGY_OPTIONS.filter(o => selectedKeys.has(o.code)).map(
                o => o.code
            ),
            custom
        )
    }, [selectedKeys, custom, saved, setCantEat])

    // 알레르기 성분·직접 입력은 건강 정보라 따로 동의해야 고를 수 있다. 못 먹는 음식은 그대로.
    const allergyConsent = useAllergyConsent()
    const needsConsent = (key: string) =>
        ALLERGY_OPTIONS.find(o => o.code === key)?.kind === 'allergy' &&
        !selectedKeys.has(key)

    const toggle = async (key: string) => {
        if (needsConsent(key) && !(await allergyConsent.ensure())) {
            setToast(
                allergyConsent.declineMessage(
                    '동의하지 않으면 알레르기는 저장하지 않아요.'
                )
            )
            return
        }
        setSelectedKeys(prev => {
            const next = new Set(prev)
            if (next.has(key)) next.delete(key)
            else next.add(key)
            return next
        })
    }

    // 직접 입력이 선택지 라벨이면 그 카드를 선택한다.
    // 묶음 재료(새우 → 갑각류)면 카드도 고르고 입력한 글자도 남긴다(내 정보 수정과 같은 규칙).
    // 추천은 카드 코드로 재료표를, 글자로 메뉴 이름을 거른다.
    // 알레르기 성분이나 직접 입력은 건강 정보라 먼저 별도 동의를 받는다(못 먹는 음식 카드는 그대로).
    const addCustom = async (label: string) => {
        const option = allergyGroupOf(label)
        if (option?.kind !== 'dislike' && !(await allergyConsent.ensure())) {
            setToast(
                allergyConsent.declineMessage(
                    '동의하지 않으면 알레르기는 저장하지 않아요.'
                )
            )
            return
        }
        if (option) {
            const notice = allergyGroupNotice(label, option)
            if (notice && !custom.includes(label)) {
                if (custom.length >= CUSTOM_ALLERGY_MAX) {
                    setToast(CUSTOM_ALLERGY_LIMIT_MESSAGE)
                    return
                }
                setCustom(prev => [...prev, label])
            }
            setSelectedKeys(prev => new Set(prev).add(option.code))
            if (notice) setToast(notice)
            return
        }
        setCustom(prev => {
            if (prev.includes(label)) return prev
            // Spring MemberCustomAllergy.MAX_COUNT(10개)를 넘으면 저장이 400으로 막힌다.
            if (prev.length >= CUSTOM_ALLERGY_MAX) {
                setToast(CUSTOM_ALLERGY_LIMIT_MESSAGE)
                return prev
            }
            return [...prev, label]
        })
    }

    const onNext = () => {
        if (submittingRef.current || isPending || saved) return
        if (!draft.userName) {
            // 이번 접속에서 가입 저장을 마쳤으면(완료 화면에서 뒤로 온 경우 등) 처음으로 보내지 않고 완료 화면으로 간다.
            // 계정 이름(username)으로는 보지 않는다. 가입 전 계정에도 서버가 이름을 줄 수 있다.
            if (draft.completed) {
                navigate('/finish-register', { replace: true })
                return
            }
            // 새로고침 등으로 앞 단계 입력이 사라졌다.
            navigate('/onboarding')
            return
        }
        submittingRef.current = true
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
        // 시안 2329:14004: 흰 바탕, 카드는 안내 아래 위쪽, 직접 입력 칸은 카드 아래.
        // 아래 여백은 고정된 다음 버튼(bottom-40)에 입력 칸이 가리지 않게 둔다.
        <div
            className={cn(
                REGISTER_SCREEN,
                'flex flex-col gap-40 bg-white pb-[calc(var(--bottom-nav-height,5.625rem)+3rem)]'
            )}>
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-gray-8">
                    알레르기나 못 먹는 음식이 있다면 <br />
                    골라 주세요
                </h1>
                <p className="text-caption-medium text-gray-5">
                    개수 상관없이 눌러 주세요. <br />더 추가하고 싶은 음식이
                    있다면 텍스트로 입력해 주세요.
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
                placeholder="직접 입력하기"
                label="알레르기 반응 음식 더 입력하기"
                values={custom}
                onAdd={addCustom}
                onRemove={label =>
                    setCustom(prev => prev.filter(v => v !== label))
                }
            />
            <NextButton
                onClick={onNext}
                disabled={isPending || saved}
                busy={isPending}
            />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
            {allergyConsent.sheet}
        </div>
    )
}
