import {
    checkPickedFile,
    checkPickedImageReadable,
    isUploadFileError,
    presignArticle,
    uploadArticleS3
} from '@/apis/upload'
import { compressImage } from '@/lib/compressImage'

// 사진은 본 앱과 같은 길(Socket presign → S3)로 올린다. 줄이면서 위치 같은 사진 정보(EXIF)도 빠진다.
export async function uploadPhoto(file: File, maxEdge = 1600): Promise<string> {
    checkPickedFile(file)
    await checkPickedImageReadable(file)
    const small = await compressImage(file, { maxEdge })
    const { putUrl, cdnUrl } = await presignArticle(small)
    await uploadArticleS3({ putUrl, file: small })
    return cdnUrl
}

export function photoErrorMessage(error: unknown): string {
    if (isUploadFileError(error)) return error.message
    return '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.'
}
