import { FormEvent, useState } from 'react'
import { AxiosError } from 'axios'

import { DEMO_ACCOUNTS, demoLogin, demoLoginErrorMessage } from '@/apis/auth'
import { unregisterPushTokenBeforeLogout } from '@/apis/push'
import { useAuthStore } from '@/store'
import { buttonClass } from '@/components/shared/buttonStyle'
import { SheetDialog } from '@/components/shared/SheetDialog'

/** 카카오 계정 없이 시연 회원으로 들어가는 시트. VITE_DEMO_LOGIN=true 빌드에서만 보인다. */
export function DemoLoginSheet({ onClose }: { onClose: () => void }) {
    const [secret, setSecret] = useState('')
    const [account, setAccount] = useState<number>(DEMO_ACCOUNTS[0].account)
    const [error, setError] = useState<string | null>(null)
    const [pending, setPending] = useState(false)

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

    // 모양과 초점은 공통 SheetDialog 하나를 쓴다(C-AX5). 예전에는 시트를 손으로 그려 Tab 이 시트 밖으로 나갔다.
    // SheetDialog 가 하는 일: body 에 그리기, 열리면 첫 입력으로 초점, Tab 은 시트 안에서만, Esc·바깥 누름으로 닫기,
    // 닫히면 여는 버튼으로 초점 돌려주기.
    return (
        <SheetDialog
            title="시연 계정으로 시작"
            onClose={onClose}
            closeLabel="시연 로그인 닫기">
            <form
                onSubmit={submit}
                className="flex flex-col gap-16">
                <label className="flex flex-col gap-8">
                    <span className="text-caption-medium text-gray-6">
                        시연 코드
                    </span>
                    <input
                        type="password"
                        autoComplete="off"
                        value={secret}
                        onChange={e => setSecret(e.target.value)}
                        className="rounded-8 text-16 border-gray-2 border px-12 py-12"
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
                                className={`rounded-8 text-16 has-[:focus-visible]:outline-primary-main flex min-h-44 cursor-pointer items-center justify-center border px-8 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
                                    account === a.account
                                        ? 'border-primary-500 text-primary-700 font-semibold'
                                        : 'border-gray-2 text-gray-7'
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
                        className="text-caption-medium text-primary-700">
                        {error}
                    </p>
                )}
                <div className="flex gap-8">
                    {/* 화면낭독기 사용자는 Esc 가 없을 수 있어 닫는 버튼을 시트 안에 둔다(신고 시트와 같음) */}
                    <button
                        type="button"
                        onClick={onClose}
                        className={`flex-1 ${buttonClass({ color: 'weak', size: 'lg' })}`}>
                        취소
                    </button>
                    <button
                        type="submit"
                        disabled={!secret.trim() || pending}
                        className={`flex-1 ${buttonClass({
                            color: 'primary',
                            size: 'lg',
                            off: !pending && !secret.trim()
                        })}`}>
                        {pending ? '들어가는 중…' : '시작하기'}
                    </button>
                </div>
            </form>
        </SheetDialog>
    )
}
