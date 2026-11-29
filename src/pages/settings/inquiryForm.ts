// 문의 입력 검사. 서버(POST /inquiries)와 같은 기준: 앞뒤 공백 뺀 길이로 제목 2–60자, 내용 10–2000자.
export const TITLE_MIN = 2
export const TITLE_MAX = 60
export const CONTENT_MIN = 10
export const CONTENT_MAX = 2000
export const EMAIL_MAX = 254

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export interface InquiryDraft {
    category: string
    title: string
    content: string
    wantsEmail: boolean
    replyEmail: string
}
export type InquiryField = 'category' | 'title' | 'content' | 'replyEmail'

export function inquiryErrors(
    d: InquiryDraft
): Partial<Record<InquiryField, string>> {
    const errors: Partial<Record<InquiryField, string>> = {}
    if (!d.category) errors.category = '문의 종류를 골라 주세요.'
    const title = d.title.trim().length
    if (title < TITLE_MIN || title > TITLE_MAX)
        errors.title = `제목은 ${TITLE_MIN}자 이상 ${TITLE_MAX}자 이하로 적어 주세요.`
    const content = d.content.trim().length
    if (content < CONTENT_MIN || content > CONTENT_MAX)
        errors.content = `내용은 ${CONTENT_MIN}자 이상 ${CONTENT_MAX}자 이하로 적어 주세요.`
    if (d.wantsEmail) {
        const email = d.replyEmail.trim()
        if (!email) errors.replyEmail = '답 받을 메일을 적어 주세요.'
        else if (email.length > EMAIL_MAX || !EMAIL.test(email))
            errors.replyEmail = '메일 주소 형식을 확인해 주세요.'
    }
    return errors
}
