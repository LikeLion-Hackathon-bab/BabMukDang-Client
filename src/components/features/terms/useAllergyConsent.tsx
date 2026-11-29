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
    const { data: terms } = useTerms()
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

    const ensure = () =>
        agreed
            ? Promise.resolve(true)
            : new Promise<boolean>(resolve => {
                  pending.current = resolve
                  setOpen(true)
              })

    const doc = terms?.find(t => t.type === 'ALLERGY') ?? null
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
    return { agreed, ensure, sheet }
}
