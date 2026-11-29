// 사진을 올리기 직전에 브라우저에서 줄인다(P01).
// 휴대폰 사진은 4000px, 3~10MB라 S3 업로드가 느리고 food-ai와 피드도 그 원본을 그대로 받는다.
// - 긴 변 MAX_LONG_EDGE 이하로 줄이고 JPEG로 다시 저장한다. Safari는 canvas에서 WebP를 못 만든다.
//   food-ai도 JPEG를 바로 읽는다.
// - 회전(EXIF Orientation)은 디코딩할 때 반영하고, 결과 파일에는 EXIF가 남지 않는다(위치 정보 제거).
//   주변 식당 찾기는 원본 File에서 GPS를 읽으므로 store에는 원본을 그대로 둔다.
// - 작은 사진도 다시 저장한다. 그래야 올라가는 모든 사진에서 위치 정보가 빠진다.
// - 디코딩하지 못하면(HEIC를 못 읽는 브라우저 등) 원본을 그대로 보낸다. 이때는 EXIF도 그대로다.

export const MAX_LONG_EDGE = 1600
export const JPEG_QUALITY = 0.82
// 디코딩 전에 막는 원본 크기. 이보다 크면 휴대폰 메모리가 모자랄 수 있다.
export const MAX_SOURCE_BYTES = 30 * 1024 * 1024

export type ImageSize = { width: number; height: number }

// 비율을 지키며 긴 변을 maxEdge 이하로. 키우지는 않는다.
export const fitWithin = (
    { width, height }: ImageSize,
    maxEdge = MAX_LONG_EDGE
): ImageSize => {
    const long = Math.max(width, height)
    if (long <= maxEdge) return { width, height }
    const scale = maxEdge / long
    return {
        width: Math.max(1, Math.round(width * scale)),
        height: Math.max(1, Math.round(height * scale))
    }
}

// GIF는 움직임이 사라지므로 손대지 않는다.
export const isCompressible = (type: string) =>
    [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/avif',
        'image/heic',
        'image/heif'
    ].includes(type.toLowerCase())

// 일부 안드로이드 선택기는 type 을 비워서 준다. 그럴 땐 확장자로 본다.
const EXT_TYPES: Record<string, string> = {
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
    avif: 'image/avif',
    heic: 'image/heic',
    heif: 'image/heif',
    gif: 'image/gif'
}
export const imageTypeOf = (file: { type: string; name: string }) =>
    file.type || EXT_TYPES[file.name.toLowerCase().split('.').pop() ?? ''] || ''

// 줄여서 올릴 수 있는 파일인지(고를 때 상한을 정하는 데 쓴다)
export const canCompress = (file: { type: string; name: string }) =>
    isCompressible(imageTypeOf(file))

const jpegName = (name: string) =>
    (name.replace(/\.[^./\\]+$/, '') || 'photo') + '.jpg'

type Decoded = { source: CanvasImageSource; size: ImageSize; close: () => void }

// img 로 디코딩한다. createImageBitmap 은 48MP 원본 전체(약 190MB)를 JS가 쥔 비트맵으로 만들지만,
// img 는 디코딩한 픽셀을 브라우저 이미지 캐시가 관리해서 메모리가 모자라면 버릴 수 있다.
// 회전은 브라우저가 반영한다(image-orientation: from-image 기본값, iOS 13.4+·Chrome 81+).
const decode = (file: Blob) =>
    new Promise<Decoded>((resolve, reject) => {
        const url = URL.createObjectURL(file)
        const img = new Image()
        img.onload = () =>
            resolve({
                source: img,
                size: { width: img.naturalWidth, height: img.naturalHeight },
                close: () => URL.revokeObjectURL(url)
            })
        img.onerror = () => {
            URL.revokeObjectURL(url)
            reject(new Error('image decode failed'))
        }
        img.src = url
    })

// HEIC/HEIF인지(type이 비면 확장자로). 안드로이드·PC Chrome은 이 형식을 열지 못한다.
export const isHeicLike = (file: { type: string; name: string }) =>
    ['image/heic', 'image/heif'].includes(imageTypeOf(file).toLowerCase())

// 이 브라우저가 사진을 열 수 있는지. 열지 못하면 미리보기도, 줄이기도 안 된다(MB-04).
export const canDecodeImage = async (file: Blob) => {
    try {
        const decoded = await decode(file)
        decoded.close()
        return true
    } catch {
        return false
    }
}

const toJpeg = (canvas: HTMLCanvasElement, quality: number) =>
    new Promise<Blob | null>(resolve =>
        canvas.toBlob(resolve, 'image/jpeg', quality)
    )

export const compressImage = async (
    file: File,
    { maxEdge = MAX_LONG_EDGE, quality = JPEG_QUALITY } = {}
): Promise<File> => {
    if (!canCompress(file) || file.size > MAX_SOURCE_BYTES) return file
    let decoded: Decoded
    try {
        decoded = await decode(file)
    } catch {
        return file
    }
    const canvas = document.createElement('canvas')
    try {
        const target = fitWithin(decoded.size, maxEdge)
        canvas.width = target.width
        canvas.height = target.height
        const ctx = canvas.getContext('2d')
        if (!ctx) return file
        // 투명한 PNG가 검게 나오지 않도록 흰 바탕을 먼저 칠한다.
        ctx.fillStyle = '#fff'
        ctx.fillRect(0, 0, target.width, target.height)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(decoded.source, 0, 0, target.width, target.height)
        const blob = await toJpeg(canvas, quality)
        if (!blob || blob.size === 0) return file
        return new File([blob], jpegName(file.name), {
            type: 'image/jpeg',
            lastModified: file.lastModified
        })
    } catch {
        return file
    } finally {
        // 캔버스 메모리를 바로 돌려준다(iOS는 캔버스 총량 제한이 있다).
        canvas.width = 0
        canvas.height = 0
        decoded.close()
    }
}
