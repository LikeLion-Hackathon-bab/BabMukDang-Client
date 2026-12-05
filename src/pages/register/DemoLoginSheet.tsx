import { FormEvent, useEffect, useRef, useState } from 'react'
import { AxiosError } from 'axios'

import { DEMO_ACCOUNTS, demoLogin, demoLoginErrorMessage } from '@/apis/auth'
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { useAuthStore } from '@/store'
import { buttonClass } from '@/components/shared/buttonStyle'

/** 카카오 계정 없이 시연 회원으로 들어가는 시트. VITE_DEMO_LOGIN=true 빌드에서만 보인다. */
export function DemoLoginSheet({ onClose }: { onClose: () => void }) {
    const [secret, setSecret] = useState('')
    const [account, setAccount] = useState<number>(DEMO_ACCOUNTS[0].account)
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)
    const inputRef = useRef<HTMLInputElement>(null)

    useEffect(() => {
        inputRef.current?.focus()
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    const submit = async (e: FormEvent) => {
        e.preventDefault()
        if (!secret.trim() || pending) return
        setPending(true)
        setError(null)
        try {
            // 이전 사람의 기기 토큰은 그 사람의 세션(refresh 쿠키)이 살아 있을 때 해제한다.
            // demoLogin 뒤에는 쿠키가 새 계정으로 바뀌어 새 계정 이름으로 DELETE 가 갈 수 있다(r4-m2, F87, 실패해도 진행).
            await unregisterPushTokenBeforeLogout()
            const res = await demoLogin(secret.trim(), account)
            // 다른 시연 계정으로 바꿔 들어올 때 이전 사람의 userId·이름·프로필이 남지 않게
            // 비우면서 새 토큰을 넣는다. Layout 은 userId 가 비었을 때만 내 정보를 다시 채운다(3차 리뷰 D1).
            // 비우기와 넣기를 한 번에 해야 다른 탭이 빈 토큰을 로그아웃으로 오해하지 않는다.
            useAuthStore.getState().switchAccount(res.data.accessToken)
            // 카카오 로그인 성공 리다이렉트와 같은 경로로 전체 이동(Layout이 refresh 쿠키로 세션을 복원)
            window.location.replace(
                res.data.signupRequired ? '/onboarding' : '/'
            )
        } catch (err) {
            setError(
                demoLoginErrorMessage((err as AxiosError)?.response?.status)
            )
            setPending(false)
        }
    }

    return (
        <div className="fixed inset-0 z-3000 flex items-end justify-center">
            <button
                type="button"
                aria-label="시연 로그인 닫기"
                className="absolute inset-0 bg-[#1F1F1F]/60"
                onClick={onClose}
            />
            <form
                role="dialog"
                aria-modal="true"
                aria-labelledby="demo-login-title"
                onSubmit={submit}
                className="relative flex w-full max-w-[480px] flex-col gap-16 rounded-t-[20px] bg-white px-20 pt-24 pb-32">
                <h2
                    id="demo-login-title"
                    className="text-body1-semibold text-gray-8">
                    시연 계정으로 시작
                </h2>
                <label className="flex flex-col gap-8">
                    <span className="text-caption-medium text-gray-6">
                        시연 코드
                    </span>
                    <input
                        ref={inputRef}
                        type="password"
                        autoComplete="off"
                        value={secret}
                        onChange={e => setSecret(e.target.value)}
                        className="rounded-8 border border-[#DADADA] px-12 py-12 text-[16px]"
                    />
                </label>
                <fieldset className="flex flex-col gap-8">
                    <legend className="text-caption-medium text-gray-6 mb-8">
                        계정
                    </legend>
                    <div className="grid grid-cols-3 gap-8">
                        {DEMO_ACCOUNTS.map(a => (
                            <label
                                key={a.account}
                                className={`rounded-8 flex min-h-44 cursor-pointer items-center justify-center border px-8 text-[16px] ${
                                    account === a.account
                                        ? 'border-primary-500 text-primary-500 font-semibold'
                                        : 'border-[#DADADA] text-[#333]'
                                }`}>
                                <input
                                    type="radio"
                                    name="demo-account"
                                    value={a.account}
                                    checked={account === a.account}
                                    onChange={() => setAccount(a.account)}
                                    className="sr-only"
                                />
                                {a.name}
                            </label>
                        ))}
                    </div>
                </fieldset>
                {error && (
                    <p
                        role="alert"
                        className="text-caption-medium text-[#E5484D]">
                        {error}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={!secret.trim() || pending}
                    className={buttonClass({
                        color: 'primary',
                        size: 'lg',
                        off: !pending && !secret.trim()
                    })}>
                    {pending ? '들어가는 중…' : '시작하기'}
                </button>
            </form>
        </div>
    )
}
