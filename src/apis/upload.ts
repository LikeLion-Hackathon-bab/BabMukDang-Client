import axios, { isAxiosError } from 'axios'
import { useAuthStore } from '@/store'
import {
    canCompress,
    canDecodeImage,
    isHeicLike,
    MAX_SOURCE_BYTES
} from '@/lib/compressImage'
import { isTokenExpiring, refreshTokens } from './client'
import { REQUEST_TIMEOUT_MS } from './timeouts'
import { resolveWsUrl } from '@/lib/runtimeConfig'

// 주소(baseURL)는 요청마다 resolveWsUrl 로 정한다. 번들에 박힌 옛 서버 주소로 Bearer 토큰을 보내지 않게(C-FU1)
const webSocketClient = axios.create({
    withCredentials: false,
    timeout: REQUEST_TIMEOUT_MS.write
})

/** 사진을 S3 에 올린다. 큰 사진은 느린 망에서 오래 걸리므로 일반 요청보다 길게 기다리고, 그래도 멈추면 실패로 끝낸다(FL-01). */
async function putToS3(putUrl: string, file: File): Promise<string | null> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS.long)
    try {
        const res = await fetch(putUrl, {
            method: 'PUT',
            headers: { 'Content-Type': normalizeContentType(file) },
            body: file,
            signal: controller.signal
        })
        if (!res.ok)
            throw new Error(
                `S3 upload failed: ${res.status} ${await res.text()}`
            )
        return res.headers.get('ETag') // 필요하면 사용
    } finally {
        clearTimeout(timer)
    }
}

// Socket presign 계약: size 는 1..10MB.
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

export class UploadTooLargeError extends Error {
    constructor(limitMb = 10) {
        super(`사진은 ${limitMb}MB 이하만 올릴 수 있어요.`)
        this.name = 'UploadTooLargeError'
    }
}

export class UploadEmptyFileError extends Error {
    constructor() {
        super('빈 파일은 올릴 수 없어요. 다른 사진을 골라 주세요.')
        this.name = 'UploadEmptyFileError'
    }
}

// 사진을 고르는 순간 확인한다. 올리기 전에 compressImage 로 줄이므로 원본은 30MB까지 받는다(P01).
// 줄이지 못해 10MB를 넘으면 presign 직전 checkUploadFile 이 막고, 화면은 그 메시지를 보여 준다.
// 화면은 이 메시지를 토스트로 보여 준다.
// GIF처럼 줄이지 않는 파일은 그대로 올라가므로 처음부터 10MB로 본다.
export const checkPickedFile = (file: File) => {
    if (!canCompress(file)) return checkUploadFile(file)
    if (file.size > MAX_SOURCE_BYTES)
        throw new UploadTooLargeError(MAX_SOURCE_BYTES / 1024 / 1024)
    if (file.size < 1) throw new UploadEmptyFileError()
}

export class UploadUnreadableImageError extends Error {
    constructor(heic = true) {
        super(
            heic
                ? '이 브라우저에서는 HEIC 사진을 열 수 없어요. JPG 사진을 골라 주세요.'
                : '사진 파일을 열 수 없어요. 다른 사진을 골라 주세요.'
        )
        this.name = 'UploadUnreadableImageError'
    }
}

// 고른 사진을 이 브라우저가 열 수 있는지 확인한다. 안드로이드·PC Chrome은 HEIC를 열지 못해서
// 미리보기가 깨지고, 줄이지 못한 원본(image/heif)이 그대로 올라가 피드에서도 보이지 않는다(MB-04).
// 그래서 고르는 순간 막고 안내한다. iOS Safari는 고를 때 JPEG로 바꿔 주거나 HEIC를 열 수 있어 통과한다.
// 이름만 .jpg 인 다른 파일이나 깨진 사진도 같다. 열어 보지 않으면 깨진 미리보기 그대로 게시됐다.
export const checkPickedImageReadable = async (file: File) => {
    if (await canDecodeImage(file)) return
    throw new UploadUnreadableImageError(isHeicLike(file))
}

// 크기 때문에 막힌 경우인지. 화면은 이때 일반 실패 문구 대신 이 메시지를 보여 준다.
export const isUploadFileError = (e: unknown): e is Error =>
    e instanceof UploadTooLargeError ||
    e instanceof UploadEmptyFileError ||
    e instanceof UploadUnreadableImageError

// 실제로 올릴 파일(줄인 뒤)을 서버 범위로 확인한다.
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
const presign = async <T = Presigned>(
    path:
        | '/uploads/presign-article'
        | '/uploads/presign-profile'
        | '/uploads/presign-owner-doc',
    file: File
): Promise<T> => {
    checkUploadFile(file)
    const body = { contentType: normalizeContentType(file), size: file.size }
    const send = async (token: string) =>
        (
            await webSocketClient.post<T>(path, body, {
                baseURL: await resolveWsUrl(),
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

// 사장님 사업자등록증(비공개). CDN 주소 없이 키와 올리기 주소만 받는다. 운영자만 서명 주소로 본다(C-QA9)
export const presignOwnerDoc = async (
    file: File
): Promise<{ key: string; putUrl: string }> => {
    const { key, putUrl } = await presign<{ key: string; putUrl: string }>(
        '/uploads/presign-owner-doc',
        file
    )
    return { key, putUrl }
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
}): Promise<string | null> => putToS3(putUrl, file)

export const uploadProfileS3 = async ({
    putUrl,
    file
}: {
    putUrl: string
    file: File
}): Promise<string | null> => putToS3(putUrl, file)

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
