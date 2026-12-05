import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { ActionToast } from '@/components'
import { TermsDocumentSheet } from '@/components/features/terms'
import type { TermsDocument, TermsType } from '@/apis/terms'
import { useAuthStore, useNoticeStore } from '@/store'
import {
    useMyAgreements,
    useSaveAgreements,
    useTerms
} from '@/query/termsQuery'
import { findAgreement, marketingResultNotice } from '@/lib/termsGuard'
import { cn } from '@/lib/utils'
import { REGISTER_SCREEN } from './registerScreen'
import { BUTTON_OFF } from '@/components/shared/buttonStyle'

// 가입 첫 단계(S03). 필수 항목만 골라도 다음으로 갈 수 있고, 선택 항목은 거부해도 된다.
// 이미 가입한 회원도 필수 약관이 바뀌면 여기로 온다(바뀐 항목만 비어 있다).
export function TermsAgreePage() {
    const navigate = useNavigate()
    const location = useLocation()
    const from = (location.state as { from?: string } | null)?.from
    const loggedIn = useAuthStore(s => !!s.accessToken)
    const { data: terms, isError, refetch } = useTerms()
    const { data: status, refetch: refetchStatus } = useMyAgreements(loggedIn)
    const showNotice = useNoticeStore(s => s.show)
    const consents = useMemo(
        () => (terms ?? []).filter(t => t.consent),
        [terms]
    )
    const [checked, setChecked] = useState<Set<TermsType>>(new Set())
    const [viewing, setViewing] = useState<TermsDocument | null>(null)
    const [toast, setToast] = useState<string | null>(null)
    const [reloading, setReloading] = useState(false)

    // 이미 동의한 항목은 체크해 둔다(약관이 바뀐 회원은 바뀐 항목만 비어 있다).
    useEffect(() => {
        if (!status) return
        setChecked(new Set(status.items.filter(i => i.agreed).map(i => i.type)))
    }, [status])

    const { mutate, isPending } = useSaveAgreements(saved => {
        const marketing = findAgreement(saved, 'MARKETING')
        const before = findAgreement(status, 'MARKETING')
        // 광고성 정보 수신은 동의·거부·철회 결과와 날짜를 알린다(정보통신망법 제50조).
        if (marketing && marketing.changedAt !== before?.changedAt) {
            const notice = marketingResultNotice(marketing, before)
            if (notice) showNotice(notice)
        }
        navigate(from && from !== location.pathname ? from : '/onboarding', {
            replace: true
        })
    })

    const allChecked =
        consents.length > 0 && consents.every(t => checked.has(t.type))
    // 약관을 받기 전(빈 목록)에는 누를 수 없다. 빈 목록이면 every 가 true 라 빈 요청을 보낸다.
    const requiredOk =
        consents.length > 0 &&
        consents.filter(t => t.required).every(t => checked.has(t.type))

    const toggle = (type: TermsType) =>
        setChecked(prev => {
            const next = new Set(prev)
            if (next.has(type)) next.delete(type)
            else next.add(type)
            return next
        })

    const toggleAll = () =>
        setChecked(allChecked ? new Set() : new Set(consents.map(t => t.type)))

    // isPending 은 다음 렌더에야 바뀐다. 같은 순간 두 번 눌러도 한 번만 보내게 ref 로 막는다.
    const submittingRef = useRef(false)
    const onNext = () => {
        if (isPending || reloading || submittingRef.current) return
        if (consents.length === 0) {
            if (isError)
                setToast('약관을 불러오지 못했어요. 다시 시도해 주세요.')
            return
        }
        if (!requiredOk) {
            setToast('필수 항목에 모두 동의해 주세요.')
            return
        }
        submittingRef.current = true
        mutate(
            consents.map(t => ({
                type: t.type,
                version: t.version,
                agreed: checked.has(t.type)
            })),
            {
                // 성공하면 다음 화면으로 가니 잠금을 풀지 않는다.
                onError: async e => {
                    if (isAxiosError(e) && e.response?.status === 409) {
                        // 바뀐 약관을 다시 받고, 지금 버전에 동의한 항목만 체크해 둔다(바뀐 항목은 다시 읽고 골라야 한다).
                        // 다시 받는 동안 버튼을 막는다(옛 버전으로 또 보내지 않게).
                        setToast('약관이 바뀌었어요. 다시 확인해 주세요.')
                        setReloading(true)
                        try {
                            await refetch()
                            const fresh = await refetchStatus()
                            setChecked(
                                new Set(
                                    (fresh.data?.items ?? [])
                                        .filter(i => i.agreed)
                                        .map(i => i.type)
                                )
                            )
                        } finally {
                            setReloading(false)
                            submittingRef.current = false
                        }
                        return
                    }
                    submittingRef.current = false
                    setToast('저장하지 못했어요. 잠시 후 다시 시도해 주세요.')
                }
            }
        )
    }

    return (
        <div
            className={cn(
                REGISTER_SCREEN,
                'flex flex-col gap-32 bg-white pb-[calc(var(--bottom-nav-height,5.625rem)+3rem)]'
            )}>
            <div className="flex flex-col gap-12 pt-24">
                <h1 className="text-title2-semibold text-black">
                    밥먹댕 이용을 위해 <br />
                    약관에 동의해 주세요.
                </h1>
                <p className="text-caption-medium text-gray-5">
                    필수 항목에 동의하면 가입할 수 있어요. 선택 항목은 나중에
                    바꿀 수 있어요.
                </p>
            </div>

            {isError && (
                <div
                    role="alert"
                    className="text-body2-medium text-gray-6 flex flex-col items-start gap-8">
                    약관을 불러오지 못했어요.
                    <button
                        type="button"
                        onClick={() => refetch()}
                        className="text-primary-700 min-h-44 underline">
                        다시 불러오기
                    </button>
                </div>
            )}

            {consents.length > 0 && (
                <div className="flex flex-col gap-4">
                    <label className="rounded-12 bg-gray-1 flex min-h-56 cursor-pointer items-center gap-12 px-16">
                        <input
                            type="checkbox"
                            checked={allChecked}
                            onChange={toggleAll}
                            className="accent-primary-700 size-22 shrink-0"
                        />
                        <span className="text-body1-semibold text-black">
                            모두 동의해요
                        </span>
                    </label>
                    <ul className="flex flex-col">
                        {consents.map(t => (
                            <li
                                key={t.type}
                                className="flex min-h-48 items-center gap-8 pl-16">
                                <label className="flex flex-1 cursor-pointer items-center gap-12 py-8">
                                    <input
                                        type="checkbox"
                                        checked={checked.has(t.type)}
                                        onChange={() => toggle(t.type)}
                                        className="accent-primary-700 size-20 shrink-0"
                                    />
                                    <span className="text-body2-medium text-gray-7">
                                        <span
                                            className={
                                                t.required
                                                    ? 'text-primary-700'
                                                    : 'text-gray-5'
                                            }>
                                            [{t.required ? '필수' : '선택'}]
                                        </span>{' '}
                                        {t.title}
                                    </span>
                                </label>
                                <button
                                    type="button"
                                    onClick={() => setViewing(t)}
                                    aria-label={`${t.title} 보기`}
                                    className="text-caption-medium text-gray-5 min-h-44 min-w-44 shrink-0 px-12 underline">
                                    보기
                                </button>
                            </li>
                        ))}
                    </ul>
                    <button
                        type="button"
                        onClick={() =>
                            setViewing(
                                terms?.find(t => t.type === 'PRIVACY_POLICY') ??
                                    null
                            )
                        }
                        className="text-caption-medium text-gray-5 mt-8 min-h-44 self-start pl-16 underline">
                        개인정보 처리방침 보기
                    </button>
                </div>
            )}

            <div className="right-app-20 fixed bottom-40">
                <button
                    type="button"
                    onClick={onNext}
                    aria-disabled={
                        !requiredOk || isPending || reloading || undefined
                    }
                    aria-busy={isPending || undefined}
                    // 필수 동의 전에는 고정 회색, 보내는 중에는 색을 둔다(DS-19)
                    className={`text-body1-semibold flex items-center gap-10 rounded-full px-16 py-12 ${
                        !requiredOk ? BUTTON_OFF : 'bg-gray-7 text-white'
                    }`}>
                    동의하고 시작하기
                </button>
            </div>

            <TermsDocumentSheet
                doc={viewing}
                onClose={() => setViewing(null)}
                onAgree={
                    viewing?.consent
                        ? () => {
                              setChecked(prev =>
                                  new Set(prev).add(viewing.type)
                              )
                              setViewing(null)
                          }
                        : undefined
                }
            />
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
