import { useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { createInquiry } from '@/apis/inquiry'
import { buttonClass } from '@/components/shared/buttonStyle'
import { newIdempotencyKey } from '@/lib/idempotencyKey'
import {
    charCount,
    CONTENT_MAX,
    inquiryErrors,
    TITLE_MAX
} from '@/pages/settings/inquiryForm'
import { PlainLayout } from '@owner/components/OwnerLayout'
import { TextArea, TextField } from '@owner/components/Field'
import { ownerErrorMessage } from '@owner/lib/ownerErrors'

// 본 앱 문의(같은 서버 문의함)로 보낸다. 운영자가 사장님 문의인 줄 알게 내용 앞에 표시를 붙인다.
export const OWNER_INQUIRY_TAG = '[사장님 웹]'

export function InquiryPage() {
    const [title, setTitle] = useState('')
    const [content, setContent] = useState('')
    const [submitted, setSubmitted] = useState(false)
    const [error, setError] = useState('')
    const key = useRef(newIdempotencyKey())
    const errors = inquiryErrors({
        category: 'ETC',
        title,
        content,
        wantsEmail: false,
        replyEmail: ''
    })
    const send = useMutation({
        mutationFn: () =>
            createInquiry(
                {
                    category: 'ETC',
                    title: title.trim(),
                    content: `${OWNER_INQUIRY_TAG} ${content.trim()}`
                },
                key.current
            ),
        onError: e =>
            setError(
                ownerErrorMessage(
                    e,
                    '보내지 못했어요. 잠시 후 다시 시도해 주세요.'
                )
            )
    })

    return (
        <PlainLayout
            title="문의하기"
            back>
            {send.isSuccess ? (
                <p
                    role="status"
                    className="text-body1-medium text-gray-8 pt-24 break-keep">
                    문의를 보냈어요. 답변은 밥먹댕 앱의 내 문의 내역과 알림으로
                    받을 수 있어요.
                </p>
            ) : (
                <form
                    noValidate
                    onSubmit={e => {
                        e.preventDefault()
                        setSubmitted(true)
                        setError('')
                        if (errors.title || errors.content) return
                        send.mutate()
                    }}
                    className="flex flex-col gap-20 pt-12">
                    <TextField
                        label="제목"
                        value={title}
                        onChange={setTitle}
                        count={{ value: charCount(title), max: TITLE_MAX }}
                        error={submitted ? errors.title : undefined}
                    />
                    <TextArea
                        label="내용"
                        value={content}
                        onChange={setContent}
                        rows={8}
                        placeholder="가게 이름과 궁금한 점을 적어 주세요."
                        count={{ value: charCount(content), max: CONTENT_MAX }}
                        error={submitted ? errors.content : undefined}
                    />
                    {error && (
                        <p
                            role="alert"
                            className="text-body2-medium text-primary-700">
                            {error}
                        </p>
                    )}
                    <button
                        type="submit"
                        disabled={send.isPending}
                        className={buttonClass({
                            size: 'lg',
                            off: send.isPending
                        })}>
                        {send.isPending ? '보내는 중…' : '보내기'}
                    </button>
                </form>
            )}
        </PlainLayout>
    )
}
