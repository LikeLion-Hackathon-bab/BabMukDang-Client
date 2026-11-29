import axios from 'axios'
import { client } from './client'
import { BaseResponse } from './dto'

// Spring TermsType. 동의 항목 5개 + 보기만 하는 개인정보 처리방침
export type TermsType =
    | 'AGE_14'
    | 'SERVICE'
    | 'PRIVACY'
    | 'ALLERGY'
    | 'MARKETING'
    | 'PRIVACY_POLICY'

export interface TermsDocument {
    type: TermsType
    title: string
    required: boolean
    /** false 면 보기만 하는 문서(개인정보 처리방침) */
    consent: boolean
    version: string
    content: string
}

export interface AgreementItem {
    type: TermsType
    title: string
    required: boolean
    currentVersion: string
    /** 지금 버전에 동의했을 때만 true */
    agreed: boolean
    agreedVersion: string | null
    /** 마지막으로 동의·철회한 시각(KST, 오프셋 없음) */
    changedAt: string | null
}

export interface AgreementStatus {
    allRequiredAgreed: boolean
    items: AgreementItem[]
}

export interface AgreementChange {
    type: TermsType
    version: string
    agreed: boolean
}

// GET /api/v1/terms: 로그인 없이 부른다(가입 전 약관 보기). 토큰 갱신을 타지 않게 기본 axios 를 쓴다.
export const getTerms = async (): Promise<TermsDocument[]> => {
    const res = await axios.get<BaseResponse<TermsDocument[]>>(
        `${import.meta.env.VITE_BASE_API_URL}/terms`
    )
    return res.data.data
}

export const getMyAgreements = async (): Promise<AgreementStatus> => {
    const res = await client.get<BaseResponse<AgreementStatus>>(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/agreements`
    )
    return res.data.data
}

export const postAgreements = async (
    agreements: AgreementChange[]
): Promise<AgreementStatus> => {
    const res = await client.post<BaseResponse<AgreementStatus>>(
        `${import.meta.env.VITE_BASE_API_URL}/members/me/agreements`,
        { agreements }
    )
    return res.data.data
}
