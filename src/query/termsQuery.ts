import {
    AgreementChange,
    AgreementStatus,
    getMyAgreements,
    getTerms,
    postAgreements
} from '@/apis/terms'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

export const TERMS_KEY = ['terms']
export const MY_AGREEMENTS_KEY = ['myAgreements']

// 약관 본문은 버전이 바뀔 때만 달라진다. 화면을 여는 동안 다시 받지 않는다.
export const useTerms = () =>
    useQuery({ queryKey: TERMS_KEY, queryFn: getTerms, staleTime: Infinity })

// 필수 약관 동의 여부. Layout 이 미동의 회원을 약관 화면으로 보낼 때 쓴다.
export const useMyAgreements = (enabled: boolean) =>
    useQuery({
        queryKey: MY_AGREEMENTS_KEY,
        queryFn: getMyAgreements,
        enabled,
        staleTime: Infinity
    })

export const useSaveAgreements = (onSaved?: (s: AgreementStatus) => void) => {
    const cache = useQueryClient()
    return useMutation({
        mutationFn: (changes: AgreementChange[]) => postAgreements(changes),
        onSuccess: status => {
            cache.setQueryData(MY_AGREEMENTS_KEY, status)
            // 알레르기 동의를 철회하면 서버가 저장된 알레르기를 지운다.
            cache.invalidateQueries({ queryKey: ['myProfileDetail'] })
            onSaved?.(status)
        }
    })
}
