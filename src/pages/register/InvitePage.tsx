import { useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { isAxiosError } from 'axios'

// public 폴더의 같은 파일(앱 아이콘)을 컴포넌트로 넣는다
import AppLogo from '../../../public/app_logo.svg?react'
import {
    clearPendingReferralCode,
    getReferralPreview,
    savePendingReferralCode
} from '@/apis/referral'
import {
    inviteLandingCopy,
    normalizeInviteCode,
    type InvitePreviewState
} from '@/lib/inviteLanding'
import { cn } from '@/lib/utils'
import { useAuthStore } from '@/store'
import { REGISTER_SCREEN } from './registerScreen'
import { KakaoLoginButton } from './StartRegisterPage'

// Spring이 만든 초대 링크(app.referral.base-url?code=…)의 도착 화면(A-08).
// 로그인한 사람은 코드를 보관하고 내 밥그릇으로 보낸다(거기서 등록 창이 열린다).
// 로그인 전이면 누가 초대했는지, 가입·로그인 뒤 무엇이 되는지 먼저 보여 준다. 바로 로그인 화면으로 보내면 맥락이 없었다.
export function InvitePage() {
    const navigate = useNavigate()
    const [params] = useSearchParams()
    const code = normalizeInviteCode(params.get('code'))
    // 저장된 토큰이 없어도 refresh 쿠키로 로그인이 되살아날 수 있어 상태를 구독한다
    const loggedIn = useAuthStore(s => Boolean(s.accessToken))

    useEffect(() => {
        if (!loggedIn) return
        if (code) savePendingReferralCode(code)
        navigate('/profile', { replace: true })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loggedIn])

    const preview = useQuery({
        queryKey: ['referral-preview', code],
        queryFn: () => getReferralPreview(code as string),
        enabled: !loggedIn && code !== null,
        retry: false,
        staleTime: 60_000,
        select: r => r.data
    })

    const state: InvitePreviewState = useMemo(() => {
        if (code === null) return { kind: 'notFound' }
        if (preview.data)
            return {
                kind: 'found',
                inviterName: preview.data.inviterName,
                status: preview.data.status
            }
        if (preview.isError)
            return isAxiosError(preview.error) &&
                preview.error.response?.status === 404
                ? { kind: 'notFound' }
                : { kind: 'unknown' }
        return { kind: 'loading' }
    }, [code, preview.data, preview.isError, preview.error])
    const copy = inviteLandingCopy(state)

    // 쓸 수 있는(또는 확인 못 한) 코드만 보관한다. 이미 쓰였거나 없는 코드는 가입 뒤 등록 실패만 남긴다
    useEffect(() => {
        if (loggedIn || !code || state.kind === 'loading') return
        if (copy.keepCode) savePendingReferralCode(code)
        else clearPendingReferralCode()
    }, [loggedIn, code, state.kind, copy.keepCode])

    if (loggedIn) return null
    return (
        <div
            className={cn(
                REGISTER_SCREEN,
                'bg-primary-200 flex flex-col items-center justify-between gap-24 pt-48 pb-[calc(var(--bottom-nav-height,5.625rem)+2.5rem)]'
            )}>
            <div className="flex w-full flex-col items-center gap-20">
                <AppLogo
                    aria-hidden="true"
                    focusable="false"
                    width={72}
                    height={72}
                    className="h-72 w-72"
                />
                <h1
                    aria-live="polite"
                    className="text-title2-semibold text-gray-8 text-center break-keep">
                    {copy.title}
                </h1>
                {copy.lines.length > 0 && (
                    <ul className="rounded-12 text-body2-medium text-gray-7 flex w-full list-disc flex-col gap-8 bg-white py-16 pr-16 pl-36">
                        {copy.lines.map(line => (
                            <li
                                key={line}
                                className="break-keep">
                                {line}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <div className="flex w-full flex-col items-center gap-12">
                {/* 처음 가입하는 사람은 가입을 마칠 때, 이미 회원이면 내 밥그릇을 열 때 보관한 코드를 등록한다 */}
                <KakaoLoginButton />
                <nav
                    aria-label="약관"
                    className="text-caption-medium text-gray-6 flex items-center gap-4">
                    <Link
                        to="/terms/SERVICE"
                        className="min-h-44 content-center px-4 underline">
                        서비스 이용약관
                    </Link>
                    <span aria-hidden="true">·</span>
                    <Link
                        to="/terms/PRIVACY_POLICY"
                        className="min-h-44 content-center px-4 underline">
                        개인정보 처리방침
                    </Link>
                </nav>
            </div>
        </div>
    )
}
