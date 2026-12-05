import { client } from './client'
import { REQUEST_TIMEOUT_MS } from './timeouts'
import { BaseResponse } from './dto'

export type DataExportStatus = 'READY' | 'EXPIRED'
export interface DataExportRequest {
    id: number
    status: DataExportStatus
    requestedAt: string
    expiresAt: string
    downloadCount: number
}
/** reauthRequired 면 새 요청 전에 다시 로그인해야 한다(내려받기는 로그인만 돼 있으면 된다) */
export interface DataExportState {
    reauthRequired: boolean
    latest: DataExportRequest | null
}

const base = () => `${import.meta.env.VITE_BASE_API_URL}/members/me/data-export`

export const getDataExportState = async (): Promise<
    BaseResponse<DataExportState>
> => {
    const res = await client.get(base())
    return res.data
}

export const requestDataExport = async (): Promise<
    BaseResponse<DataExportRequest>
> => {
    const res = await client.post(base())
    return res.data
}

/** 인증 헤더가 붙은 client 로 받는다. 공개 주소를 만들지 않는다. */
export const downloadDataExport = async (
    id: number
): Promise<{ blob: Blob; filename: string | null }> => {
    const res = await client.get(`${base()}/${id}/download`, {
        responseType: 'blob',
        // 파일 내려받기는 느린 망에서 오래 걸릴 수 있다(FL-01)
        timeout: REQUEST_TIMEOUT_MS.long
    })
    const disposition = String(res.headers?.['content-disposition'] ?? '')
    return { blob: res.data as Blob, filename: filenameOf(disposition) }
}

/** Content-Disposition 의 filename(또는 filename*) */
export function filenameOf(disposition: string): string | null {
    const star = /filename\*=(?:UTF-8'')?([^;]+)/i.exec(disposition)
    if (star) {
        try {
            return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ''))
        } catch {
            // 아래 filename 으로
        }
    }
    const plain = /filename="?([^";]+)"?/i.exec(disposition)
    return plain ? plain[1].trim() : null
}
