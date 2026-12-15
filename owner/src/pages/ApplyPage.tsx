import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { buttonClass } from '@/components/shared/buttonStyle'
import { LoadError, LoadingText } from '@/components/shared/LoadState'
import { applyOwner } from '@owner/apis/owner'
import { PlainLayout } from '@owner/components/OwnerLayout'
import { TextField } from '@owner/components/Field'
import { PhotoField } from '@owner/components/PhotoField'
import { uploadOwnerDoc } from '@owner/lib/photo'
import {
    checkBusinessNumber,
    formatBusinessNumber
} from '@owner/lib/businessNumber'
import {
    pickKakaoPlaceUrl,
    validateMerchantForm,
    type MerchantForm
} from '@owner/lib/merchantForm'
import { ownerErrorMessage } from '@owner/lib/ownerErrors'
import { OWNER_ME_KEY, useOwnerMe } from '@owner/query'
import { OWNER_TERMS } from '@owner/lib/terms'

export function ApplyPage() {
    const me = useOwnerMe()
    if (me.isPending) return <LoadingText text="불러오는 중…" />
    if (me.isError)
        return (
            <LoadError
                text="내 정보를 불러오지 못했어요."
                onRetry={() => void me.refetch()}
            />
        )
    const state = me.data.state
    if (state === 'PENDING' || state === 'APPROVED' || state === 'SUSPENDED')
        return (
            <Navigate
                to="/"
                replace
            />
        )
    // 반려 뒤 다시 신청: 이전에 쓴 가게 정보를 채워 둔다
    const prev = me.data.merchant
    return (
        <ApplyForm
            initial={{
                name: prev?.name ?? '',
                address: prev?.address ?? '',
                phone: prev?.phone ?? '',
                kakaoPlaceUrl: prev?.kakaoPlaceUrl ?? ''
            }}
        />
    )
}

export function ApplyForm({ initial }: { initial: MerchantForm }) {
    const navigate = useNavigate()
    const cache = useQueryClient()
    const [form, setForm] = useState<MerchantForm>(initial)
    const [businessNumber, setBusinessNumber] = useState('')
    const [certificate, setCertificate] = useState<string | null>(null)
    const [uploading, setUploading] = useState(false)
    const [agreed, setAgreed] = useState(false)
    const [submitted, setSubmitted] = useState(false)
    const [serverError, setServerError] = useState('')

    const errors = validateMerchantForm(form)
    const bn = checkBusinessNumber(businessNumber)
    const bnError =
        bn === 'empty'
            ? '사업자등록번호를 써 주세요.'
            : bn === 'short'
              ? '숫자 10자리예요.'
              : bn === 'invalid'
                ? '번호가 맞지 않아요. 사업자등록증의 번호를 다시 확인해 주세요.'
                : undefined
    const certError = certificate
        ? undefined
        : '사업자등록증 사진을 올려 주세요.'
    const termsError = agreed ? undefined : '약관에 동의해 주세요.'
    const ok =
        Object.keys(errors).length === 0 &&
        !bnError &&
        !certError &&
        !termsError

    const apply = useMutation({
        mutationFn: applyOwner,
        onSuccess: data => {
            cache.setQueryData(OWNER_ME_KEY, data)
            navigate('/', { replace: true })
        },
        onError: e =>
            setServerError(
                ownerErrorMessage(
                    e,
                    '신청하지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
            )
    })

    const set = (key: keyof MerchantForm) => (v: string) =>
        setForm(f => ({ ...f, [key]: v }))
    const show = (msg?: string) => (submitted ? msg : undefined)

    const submit = (e: React.FormEvent) => {
        e.preventDefault()
        setSubmitted(true)
        setServerError('')
        if (!ok || uploading || !certificate) return
        apply.mutate({
            merchantName: form.name.trim(),
            address: form.address.trim(),
            phone: form.phone.trim(),
            kakaoPlaceUrl: form.kakaoPlaceUrl.trim() || null,
            businessNumber,
            certificateImageKey: certificate,
            termsAgreed: true
        })
    }

    return (
        <PlainLayout title="가게 등록 신청">
            <form
                noValidate
                onSubmit={submit}
                className="flex flex-col gap-20 pt-12">
                <p className="text-body2-medium text-gray-6 break-keep">
                    확인이 끝나면 가게 소식을 올리고 쿠폰을 확인할 수 있어요.
                    보통 1~2일 걸려요.
                </p>
                <TextField
                    label="가게 이름"
                    value={form.name}
                    onChange={set('name')}
                    maxLength={100}
                    placeholder="예: 한빛국밥 마포점"
                    error={show(errors.name)}
                />
                <TextField
                    label="가게 주소"
                    value={form.address}
                    onChange={set('address')}
                    maxLength={200}
                    autoComplete="street-address"
                    placeholder="예: 서울 마포구 월드컵로 1"
                    error={show(errors.address)}
                />
                <TextField
                    label="가게 전화번호"
                    type="tel"
                    inputMode="tel"
                    value={form.phone}
                    onChange={set('phone')}
                    maxLength={13}
                    placeholder="예: 02-123-4567"
                    error={show(errors.phone)}
                />
                <TextField
                    label="카카오맵 가게 링크"
                    optional
                    type="url"
                    inputMode="url"
                    value={form.kakaoPlaceUrl}
                    onChange={v => set('kakaoPlaceUrl')(pickKakaoPlaceUrl(v))}
                    placeholder="https://place.map.kakao.com/..."
                    hint="카카오맵에서 가게를 열고 공유 → 링크 복사를 눌러 붙여 넣어요. 손님이 소식에서 길 찾기를 할 수 있어요."
                    error={
                        form.kakaoPlaceUrl ? errors.kakaoPlaceUrl : undefined
                    }
                />
                <TextField
                    label="사업자등록번호"
                    inputMode="numeric"
                    value={businessNumber}
                    onChange={v => setBusinessNumber(formatBusinessNumber(v))}
                    placeholder="123-45-67890"
                    hint="번호는 확인에만 쓰고 끝 4자리만 남겨요."
                    error={bn === 'invalid' || submitted ? bnError : undefined}
                />
                <PhotoField
                    label="사업자등록증 사진"
                    required
                    hint="번호와 상호가 잘 보이게 찍어 주세요. 운영자만 확인하고, 결정 30일 뒤 지워요."
                    value={certificate}
                    onChange={setCertificate}
                    onBusyChange={setUploading}
                    maxEdge={2000}
                    upload={uploadOwnerDoc}
                />
                {submitted && certError && (
                    <p
                        role="alert"
                        className="text-caption-medium text-primary-700 -mt-12">
                        {certError}
                    </p>
                )}
                <fieldset className="rounded-12 bg-gray-1 flex flex-col gap-10 p-16">
                    <legend className="sr-only">사장님 약관</legend>
                    <p className="text-body2-semibold text-gray-7">
                        사장님 약관
                    </p>
                    <ul className="text-caption-medium text-gray-6 flex list-disc flex-col gap-4 pl-16 break-keep">
                        {OWNER_TERMS.map(t => (
                            <li key={t}>{t}</li>
                        ))}
                    </ul>
                    <label className="text-body2-semibold text-gray-8 flex min-h-44 items-center gap-10">
                        <input
                            type="checkbox"
                            checked={agreed}
                            onChange={e => setAgreed(e.target.checked)}
                            className="accent-gray-7 size-20"
                        />
                        약관을 읽고 동의해요
                    </label>
                    {submitted && termsError && (
                        <p
                            role="alert"
                            className="text-caption-medium text-primary-700">
                            {termsError}
                        </p>
                    )}
                </fieldset>
                {serverError && (
                    <p
                        role="alert"
                        className="text-body2-medium text-primary-700">
                        {serverError}
                    </p>
                )}
                <button
                    type="submit"
                    disabled={apply.isPending || uploading}
                    className={buttonClass({
                        size: 'lg',
                        off: apply.isPending || uploading
                    })}>
                    {apply.isPending ? '보내는 중…' : '신청하기'}
                </button>
            </form>
        </PlainLayout>
    )
}
