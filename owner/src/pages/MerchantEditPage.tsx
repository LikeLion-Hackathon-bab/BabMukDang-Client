import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useHeader } from '@/hooks/useHeader'
import { buttonClass } from '@/components/shared/buttonStyle'
import { LoadingText } from '@/components/shared/LoadState'
import { updateMerchant, type OwnerMe } from '@owner/apis/owner'
import { TextField } from '@owner/components/Field'
import {
    pickKakaoPlaceUrl,
    validateMerchantForm,
    type MerchantForm
} from '@owner/lib/merchantForm'
import { ownerErrorMessage } from '@owner/lib/ownerErrors'
import { OWNER_ME_KEY, useOwnerMe } from '@owner/query'

export function MerchantEditPage() {
    const { setTitle } = useHeader()
    useEffect(() => {
        setTitle('가게 정보 고치기')
    }, [setTitle])
    const me = useOwnerMe()
    const m = me.data?.merchant
    if (!m) return <LoadingText text="불러오는 중…" />
    return (
        <MerchantEditForm
            initial={{
                name: m.name,
                address: m.address,
                phone: m.phone,
                kakaoPlaceUrl: m.kakaoPlaceUrl ?? ''
            }}
        />
    )
}

function MerchantEditForm({ initial }: { initial: MerchantForm }) {
    const navigate = useNavigate()
    const cache = useQueryClient()
    const [form, setForm] = useState(initial)
    const [submitted, setSubmitted] = useState(false)
    const [serverError, setServerError] = useState('')
    const errors = validateMerchantForm(form)
    const show = (k: keyof MerchantForm) => (submitted ? errors[k] : undefined)
    const save = useMutation({
        mutationFn: updateMerchant,
        onSuccess: merchant => {
            cache.setQueryData<OwnerMe>(OWNER_ME_KEY, prev =>
                prev ? { ...prev, merchant } : prev
            )
            navigate('/shop', { replace: true })
        },
        onError: e =>
            setServerError(
                ownerErrorMessage(
                    e,
                    '저장하지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
            )
    })
    const set = (key: keyof MerchantForm) => (v: string) =>
        setForm(f => ({ ...f, [key]: v }))
    return (
        <form
            noValidate
            onSubmit={e => {
                e.preventDefault()
                setSubmitted(true)
                setServerError('')
                if (Object.keys(errors).length > 0) return
                save.mutate({
                    name: form.name.trim(),
                    address: form.address.trim(),
                    phone: form.phone.trim(),
                    kakaoPlaceUrl: form.kakaoPlaceUrl.trim() || null
                })
            }}
            className="flex flex-col gap-20 pt-12">
            <TextField
                label="가게 이름"
                value={form.name}
                onChange={set('name')}
                maxLength={100}
                error={show('name')}
            />
            <TextField
                label="가게 주소"
                value={form.address}
                onChange={set('address')}
                maxLength={200}
                error={show('address')}
            />
            <TextField
                label="가게 전화번호"
                type="tel"
                inputMode="tel"
                value={form.phone}
                onChange={set('phone')}
                maxLength={13}
                error={show('phone')}
            />
            <TextField
                label="카카오맵 가게 링크"
                optional
                type="url"
                inputMode="url"
                value={form.kakaoPlaceUrl}
                onChange={v => set('kakaoPlaceUrl')(pickKakaoPlaceUrl(v))}
                error={form.kakaoPlaceUrl ? errors.kakaoPlaceUrl : undefined}
            />
            {serverError && (
                <p
                    role="alert"
                    className="text-body2-medium text-primary-700">
                    {serverError}
                </p>
            )}
            <button
                type="submit"
                disabled={save.isPending}
                className={buttonClass({ size: 'lg', off: save.isPending })}>
                {save.isPending ? '저장하는 중…' : '저장하기'}
            </button>
        </form>
    )
}
