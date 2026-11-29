import { useRef, useState } from 'react'
import { useAuthStore } from '@/store'
import {
    useMyAgreements,
    useSaveAgreements,
    useTerms
} from '@/query/termsQuery'
import { findAgreement } from '@/lib/termsGuard'
import { TermsDocumentSheet } from './TermsDocumentSheet'

/**
 * 알레르기는 건강 정보라 따로 동의한 회원만 입력할 수 있다(개인정보 보호법 제23조, TimeToEat#326).
 * 동의하지 않은 회원이 알레르기를 고르면 그때 동의 화면을 띄운다.
 * ensure() 는 이미 동의했으면 바로 true, 아니면 화면을 띄워 동의하면 true, 닫으면 false.
 */
export function useAllergyConsent() {
    const loggedIn = useAuthStore(s => !!s.accessToken)
    const { data: status } = useMyAgreements(loggedIn)
    const { data: terms, refetch: refetchTerms } = useTerms()
    const [open, setOpen] = useState(false)
    const pending = useRef<((ok: boolean) => void) | null>(null)
    const { mutate, isPending } = useSaveAgreements()

    const item = findAgreement(status, 'ALLERGY')
    // 상태를 모르면(옛 서버·확인 실패) 막지 않는다. 서버가 다시 확인한다.
    const agreed = !status || !item || item.agreed

    const finish = (ok: boolean) => {
        setOpen(false)
        pending.current?.(ok)
        pending.current = null
    }

    const doc = terms?.find(t => t.type === 'ALLERGY') ?? null

    // 마지막 ensure 가 동의 거부가 아니라 약관을 못 받아 실패했는지. 안내 문구를 고르는 데 쓴다.
    const unavailable = useRef(false)
    const declineMessage = (fallback: string) =>
        unavailable.current
            ? '약관을 불러오지 못했어요. 잠시 후 다시 시도해 주세요.'
            : fallback

    const ensure = () => {
        unavailable.current = false
        if (agreed) return Promise.resolve(true)
        // 약관 본문을 못 받았으면 동의 화면을 띄울 수 없다. 다시 받아 두고 이번에는 고르지 않는다.
        if (!doc) {
            unavailable.current = true
            refetchTerms()
            return Promise.resolve(false)
        }
        // 이미 떠 있는 요청은 거절로 끝내고 새 요청을 받는다(약속이 남지 않게).
        pending.current?.(false)
        return new Promise<boolean>(resolve => {
            pending.current = resolve
            setOpen(true)
        })
    }
    const sheet = (
        <TermsDocumentSheet
            doc={open ? doc : null}
            onClose={() => finish(false)}
            busy={isPending}
            agreeLabel="동의하고 알레르기 입력하기"
            onAgree={() =>
                doc &&
                mutate(
                    [{ type: 'ALLERGY', version: doc.version, agreed: true }],
                    {
                        onSuccess: () => finish(true),
                        onError: () => finish(false)
                    }
                )
            }
        />
    )
    return { agreed, ensure, declineMessage, sheet }
}
