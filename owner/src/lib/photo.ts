import {
    checkPickedFile,
    checkPickedImageReadable,
    isUploadFileError,
    presignArticle,
    presignOwnerDoc,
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

/** 올린 값과 화면 미리보기. 비공개 서류는 값이 키라 미리보기를 이 기기의 사진으로 따로 둔다 */
export type UploadedPhoto = { value: string; preview: string }

// 사업자등록증은 공개 주소 없이 비공개 키로 올린다(C-QA9). 미리보기는 기기 안의 사진으로만 보인다.
export async function uploadOwnerDoc(
    file: File,
    maxEdge = 2000
): Promise<UploadedPhoto> {
    checkPickedFile(file)
    await checkPickedImageReadable(file)
    const small = await compressImage(file, { maxEdge })
    const { key, putUrl } = await presignOwnerDoc(small)
    await uploadArticleS3({ putUrl, file: small })
    return { value: key, preview: URL.createObjectURL(small) }
}

export function photoErrorMessage(error: unknown): string {
    if (isUploadFileError(error)) return error.message
    return '사진을 올리지 못했어요. 잠시 후 다시 시도해 주세요.'
}
