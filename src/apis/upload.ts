import axios, { isAxiosError } from 'axios'
import { useAuthStore } from '@/store'
import { isTokenExpiring, refreshTokens } from './client'

const webSocketClient = axios.create({
    baseURL: import.meta.env.VITE_WEBSOCKET_URL,
    withCredentials: false
})

// Socket presign 계약(qa-cloud/contracts/upload-presign.md): size 는 1..10MB.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export class UploadTooLargeError extends Error {
    constructor() {
        super('사진은 10MB 이하만 올릴 수 있어요.')
        this.name = 'UploadTooLargeError'
    }
}

export class UploadEmptyFileError extends Error {
    constructor() {
        super('빈 파일은 올릴 수 없어요. 다른 사진을 골라 주세요.')
        this.name = 'UploadEmptyFileError'
    }
}

// 고른 파일을 서버 범위로 미리 확인한다. 화면은 이 메시지를 토스트로 보여 준다.
export const checkUploadFile = (file: File) => {
    if (file.size > MAX_UPLOAD_BYTES) throw new UploadTooLargeError()
    if (file.size < 1) throw new UploadEmptyFileError()
}

type Presigned = { key: string; putUrl: string; cdnUrl: string }

const accessToken = async (forceRefresh = false): Promise<string> => {
    const current = useAuthStore.getState().accessToken
    if (!forceRefresh && current && !isTokenExpiring(current)) return current
    return (await refreshTokens()).data.accessToken
}

// presign 은 Socket 이 토큰 sub 로 사용자를 정한다. 본문 userId 는 보내지 않는다.
// contentType 은 PUT 헤더와 같은 normalizeContentType 값, size 는 정확한 바이트 수(서명에 들어간다).
const presign = async (
    path: '/uploads/presign-article' | '/uploads/presign-profile',
    file: File
): Promise<Presigned> => {
    checkUploadFile(file)
    const body = { contentType: normalizeContentType(file), size: file.size }
    const send = async (token: string) =>
        (
            await webSocketClient.post<Presigned>(path, body, {
                headers: { Authorization: `Bearer ${token}` }
            })
        ).data
    try {
        return await send(await accessToken())
    } catch (e) {
        // 토큰이 막 만료된 경우 한 번만 갱신해서 다시 보낸다.
        if (isAxiosError(e) && e.response?.status === 401)
            return await send(await accessToken(true))
        throw e
    }
}

// 1) presign 받기
export const presignArticle = async (file: File): Promise<Presigned> => {
    const { key, putUrl, cdnUrl } = await presign(
        '/uploads/presign-article',
        file
    )
    return { key, putUrl, cdnUrl }
}

export const presignProfile = async (file: File): Promise<Presigned> => {
    const { key, putUrl, cdnUrl } = await presign(
        '/uploads/presign-profile',
        file
    )
    return { key, putUrl, cdnUrl }
}

export const uploadArticleS3 = async ({
    putUrl,
    file
}: {
    putUrl: string
    file: File
}): Promise<string | null> => {
    const res = await fetch(putUrl, {
        method: 'PUT',
        headers: { 'Content-Type': normalizeContentType(file) },
        body: file
    })
    if (!res.ok)
        throw new Error(`S3 upload failed: ${res.status} ${await res.text()}`)
    return res.headers.get('ETag') // 필요하면 사용
}

export const uploadProfileS3 = async ({
    putUrl,
    file
}: {
    putUrl: string
    file: File
}): Promise<string | null> => {
    const res = await fetch(putUrl, {
        method: 'PUT',
        headers: { 'Content-Type': normalizeContentType(file) },
        body: file // Blob or ArrayBuffer
    })
    if (!res.ok)
        throw new Error(`S3 upload failed: ${res.status} ${await res.text()}`)
    return res.headers.get('ETag') // 필요하면 사용
}

export const normalizeContentType = (file: File) => {
    if (file.type) return file.type // 정상: image/png 등
    const name = file.name.toLowerCase()
    if (name.endsWith('.jpg') || name.endsWith('.jpeg')) return 'image/jpeg'
    if (name.endsWith('.png')) return 'image/png'
    if (name.endsWith('.webp')) return 'image/webp'
    if (name.endsWith('.gif')) return 'image/gif'
    if (name.endsWith('.avif')) return 'image/avif'
    // iOS HEIC 같은 케이스 → 서버에서 변환 파이프라인이 없다면 jpeg로 업로드 권장
    if (name.endsWith('.heic') || name.endsWith('.heif')) return 'image/heic'
    return 'application/octet-stream'
}
