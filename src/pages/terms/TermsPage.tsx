import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useHeader } from '@/hooks'
import { ActionToast } from '@/components'
import type { AgreementItem } from '@/apis/terms'
import { useAuthStore } from '@/store'
import {
    useMyAgreements,
    useSaveAgreements,
    useTerms
} from '@/query/termsQuery'
import { formatAgreementDate, marketingResultNotice } from '@/lib/termsGuard'

// 약관 및 동의: 약관 본문 보기, 선택 동의(알레르기·광고성 정보) 바꾸기. 로그인 전에는 보기만 된다.
export function TermsPage() {
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle('약관 및 동의')
    }, [])
    const loggedIn = useAuthStore(s => !!s.accessToken)
    const { data: terms, isError, refetch } = useTerms()
    const { data: status } = useMyAgreements(loggedIn)
    const [toast, setToast] = useState<string | null>(null)
    // 알레르기 동의를 끄면 저장된 알레르기를 지운다. 한 번 더 확인받는다.
    const [confirmAllergyOff, setConfirmAllergyOff] = useState(false)
    // 철회 확인이 뜨면 키보드 사용자가 바로 고를 수 있게 "철회하기"로 초점을 옮긴다.
    const withdrawRef = useRef<HTMLButtonElement>(null)
    useEffect(() => {
        if (confirmAllergyOff) withdrawRef.current?.focus()
    }, [confirmAllergyOff])
    const { mutate, isPending } = useSaveAgreements()

    const optional = (status?.items ?? []).filter(i => !i.required)

    const change = (item: AgreementItem, agreed: boolean) => {
        if (isPending) return
        if (item.type === 'ALLERGY' && !agreed && !confirmAllergyOff) {
            setConfirmAllergyOff(true)
            return
        }
        if (item.type === 'ALLERGY') setConfirmAllergyOff(false)
        mutate([{ type: item.type, version: item.currentVersion, agreed }], {
            onSuccess: saved => {
                const after = saved.items.find(i => i.type === item.type)
                if (item.type === 'MARKETING')
                    setToast(marketingResultNotice(after))
                else
                    setToast(
                        agreed
                            ? '알레르기 정보 수집·이용에 동의했어요.'
                            : '동의를 철회했어요. 저장된 알레르기 정보를 지웠어요.'
                    )
            },
            onError: () =>
                setToast('바꾸지 못했어요. 잠시 후 다시 시도해 주세요.')
        })
    }

    return (
        <div className="flex flex-col gap-24 pt-16 pb-24">
            <section className="flex flex-col gap-8">
                <h2 className="text-body1-semibold text-black">약관 보기</h2>
                {isError && (
                    <button
                        type="button"
                        onClick={() => refetch()}
                        className="text-body2-medium text-primary-700 min-h-44 self-start underline">
                        약관을 불러오지 못했어요. 다시 불러오기
                    </button>
                )}
                <ul className="rounded-12 flex flex-col bg-white">
                    {(terms ?? []).map(t => (
                        <li key={t.type}>
                            <Link
                                to={`/terms/${t.type}`}
                                className="text-body2-medium text-gray-7 flex min-h-48 items-center justify-between px-16">
                                <span>{t.title}</span>
                                <span className="text-caption-medium text-gray-5">
                                    {t.version}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            {loggedIn && optional.length > 0 && (
                <section className="flex flex-col gap-8">
                    <h2 className="text-body1-semibold text-black">
                        선택 동의
                    </h2>
                    <ul className="rounded-12 flex flex-col bg-white">
                        {optional.map(item => (
                            <li
                                key={item.type}
                                className="flex min-h-56 items-center justify-between gap-12 px-16 py-8">
                                <div className="flex flex-col gap-2">
                                    <span className="text-body2-medium text-gray-7">
                                        {item.title}
                                    </span>
                                    <span className="text-caption-medium text-gray-5">
                                        {item.changedAt
                                            ? `${formatAgreementDate(item.changedAt)} ${item.agreed ? '동의' : '철회'}`
                                            : '동의하지 않음'}
                                    </span>
                                </div>
                                <label className="flex min-h-44 cursor-pointer items-center gap-8">
                                    <span className="sr-only">
                                        {item.title}
                                    </span>
                                    <input
                                        type="checkbox"
                                        role="switch"
                                        checked={item.agreed}
                                        aria-checked={item.agreed}
                                        disabled={isPending}
                                        onChange={e =>
                                            change(item, e.target.checked)
                                        }
                                        className="accent-primary-700 size-22"
                                    />
                                </label>
                            </li>
                        ))}
                    </ul>
                    {confirmAllergyOff && (
                        <div
                            role="alert"
                            className="rounded-12 flex flex-col gap-8 bg-white px-16 py-12">
                            <p className="text-body2-medium text-gray-7">
                                철회하면 저장된 알레르기 정보가 지워져요.
                            </p>
                            <div className="flex gap-8">
                                <button
                                    ref={withdrawRef}
                                    type="button"
                                    onClick={() => {
                                        const item = optional.find(
                                            i => i.type === 'ALLERGY'
                                        )
                                        if (item) change(item, false)
                                    }}
                                    className="text-body2-medium text-primary-700 min-h-44 px-8 underline">
                                    철회하기
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setConfirmAllergyOff(false)}
                                    className="text-body2-medium text-gray-6 min-h-44 px-8">
                                    취소
                                </button>
                            </div>
                        </div>
                    )}
                    <p className="text-caption-medium text-gray-5">
                        필수 약관 동의는 회원 탈퇴로 철회할 수 있어요.
                    </p>
                </section>
            )}
            <ActionToast
                message={toast}
                onClose={() => setToast(null)}
            />
        </div>
    )
}
