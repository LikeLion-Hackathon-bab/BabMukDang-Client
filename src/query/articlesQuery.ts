import { useMemo } from 'react'
import { isAxiosError } from 'axios'
import {
    useInfiniteQuery,
    useMutation,
    useQuery,
    useQueryClient
} from '@tanstack/react-query'
import { ARTICLE_LIST_ROOTS, patchArticleLike } from '@/lib/articleCachePatch'
import { compressImage } from '@/lib/compressImage'
import { IDEMPOTENT_RETRY } from '@/lib/transientError'
import { apiErrorOf } from '@/lib/serverCopy'
import { mergeHomePages, nextHomePage } from '@/lib/homeFeed'
import {
    getArticle,
    getArticleComments,
    getHomeArticles,
    postArticle,
    presignArticle,
    uploadArticleS3,
    getArticlesByMember,
    deleteArticle,
    deleteArticleComment,
    likeArticle,
    postArticleComment
} from '@/apis'
import {
    ArticlePostRequest,
    CommentPostRequest,
    LikePostResponse
} from '@/apis/dto'

// 고치기 화면은 staleTime 0 으로 부른다. 들어올 때 늘 새 버전을 받는다(C-SP3)
export const useGetArticle = (
    articleId: number,
    options: { staleTime?: number } = {}
) => {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['article', articleId],
        queryFn: () => getArticle(articleId),
        ...options,
        // 없는 글·숨긴 글(404)은 다시 물어도 같다. 한 번 더 기다리지 않고 바로 안내한다
        retry: (failureCount, error) =>
            apiErrorOf(error).status !== 404 && failureCount < 1
    })
    return { data: data, isLoading, error, refetch }
}

export const useGetArticleComments = (articleId: number) => {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['articleComments', articleId],
        queryFn: () => getArticleComments(articleId)
    })
    return { data: data, isLoading, error, refetch }
}

// 홈은 10건씩 이어서 불러온다. 예전에는 첫 10건만 불러와서 24시간 안의 글이 더 있어도 볼 수 없었다.
export const useGetHomeArticles = () => {
    const {
        data,
        isLoading,
        error,
        refetch,
        hasNextPage,
        fetchNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        isFetching
    } = useInfiniteQuery({
        queryKey: ['homeArticles'],
        queryFn: ({ pageParam }) => getHomeArticles(pageParam),
        initialPageParam: 0,
        getNextPageParam: nextHomePage
    })
    const posts = useMemo(() => mergeHomePages(data?.pages), [data])
    return {
        posts,
        isLoading,
        error,
        refetch,
        hasNextPage,
        fetchNextPage,
        isFetchingNextPage,
        isFetchNextPageError,
        isFetching
    }
}

type UploadAndPostVars = {
    currentUserId: string
    file: File
    // cdnUrl을 받아서 최종 ArticlePostRequest를 만드는 빌더
    buildRequest: (cdnUrl: string) => ArticlePostRequest
}

// 고른 사진(File)마다 올린 주소와 작성 키를 기억한다.
// 서버가 글을 저장했는데 응답만 끊기면 화면은 실패로 보고 다시 보낸다. 예전에는 그때마다 사진을 새로 올리고
// 글도 하나 더 만들었다. 같은 주소와 같은 키로 다시 보내면 서버가 처음 만든 글을 돌려준다.
// 화면을 오가도 File 은 같은 객체라 남고, 다른 사진을 고르면 새로 시작한다.
const attempts = new WeakMap<File, { cdnUrl: string; idempotencyKey: string }>()

// 영문·숫자·- 로 된 키(서버 형식: 8~64자). randomUUID 는 https 나 localhost 에서만 있다.
export const newIdempotencyKey = () => {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto)
        return crypto.randomUUID()
    const part = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0')
    return `${Date.now().toString(36)}-${part()}-${part()}`
}

// 서버가 받았는지 모를 때만 같은 사진·키로 다시 보낸다(응답 없음, 시간 초과, 5xx 등).
// 4xx 는 서버가 받고 거절했다는 뜻이라, 같은 값으로 다시 보내도 또 거절된다. 그때는 처음부터 다시 올린다.
const keepForRetry = (e: unknown) => {
    const status = isAxiosError(e) ? e.response?.status : undefined
    if (status === undefined) return true
    return status >= 500 || status === 401 || status === 408 || status === 429
}

export const useUploadArticle = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: async ({
            currentUserId,
            file,
            buildRequest
        }: UploadAndPostVars) => {
            // 1) presign
            // 사용자는 Socket 이 토큰으로 정한다. currentUserId 는 호출부 호환으로만 남긴다.
            void currentUserId
            // 게시 요청이 실패해 다시 누르면 이미 올린 사진과 같은 키를 다시 쓴다.
            let attempt = attempts.get(file)
            if (!attempt) {
                // 0) 긴 변 1600px JPEG로 줄인다(P01). 위치 EXIF는 식당 찾기에서 원본으로 이미 읽었다.
                const upload = await compressImage(file)
                const { putUrl, cdnUrl } = await presignArticle(upload)

                // 2) S3 업로드
                await uploadArticleS3({ putUrl, file: upload })
                attempt = { cdnUrl, idempotencyKey: newIdempotencyKey() }
                attempts.set(file, attempt)
            }

            // 3) Spring에 게시물 생성
            const req = buildRequest(attempt.cdnUrl) // ← imageUrl을 여기서 주입
            try {
                await postArticle({
                    ...req,
                    idempotencyKey: attempt.idempotencyKey
                })
            } catch (e) {
                if (!keepForRetry(e)) attempts.delete(file)
                throw e
            }
            attempts.delete(file)
        },
        onSuccess,
        onError
    })

    return { mutate, isPending, error }
}

// 사용 예시
// const { mutate: uploadAndPost, isPending } = useUploadArticle(
//     () => toast.success('업로드 완료'),
//     (e) => toast.error(e.message)
//   );

//   // 폼 submit 시:
//   uploadAndPost({
//     currentUserId: user.id.toString(),
//     file, // <input type="file"> 로 받은 File
//     buildRequest: (cdnUrl) => ({
//       imageUrl: cdnUrl,
//       method,            // 'ALBUM' | 'CAMERA'
//       mealDate,          // 'YYYY-MM-DD'
//       mealTime,          // 'HH:mm'
//       restaurant,        // RestaurantInfo
//       taggedMemberIds,   // number[]
//     }),
//   });

export const useLikeArticle = (
    onSuccess: (data: LikePostResponse) => void,
    onError: (e: Error) => void
) => {
    const cache = useQueryClient()
    const { mutate, isPending, error } = useMutation({
        mutationFn: ({
            articleId,
            like
        }: {
            articleId: number
            like: boolean
        }) => likeArticle(articleId, like),
        // 좋아요는 PUT/DELETE 라 다시 보내도 결과가 같다. 배포 중 잠깐 502 가 나도 사용자가 다시 누르지 않게 한다(TM-2).
        ...IDEMPOTENT_RETRY,
        onSuccess: (data, { articleId }) => {
            // 서버가 준 결과를 다른 화면 캐시(홈·상세·내 글 등)에도 바로 넣는다(ST-08).
            // 그래야 상세에서 누르고 돌아왔을 때 홈 카드가 옛 수를 잠깐 보이지 않는다.
            if (data && typeof data.likeCount === 'number')
                cache.setQueriesData<unknown>(
                    {
                        predicate: q =>
                            ARTICLE_LIST_ROOTS.has(String(q.queryKey[0]))
                    },
                    (old: unknown) =>
                        old === undefined
                            ? old
                            : patchArticleLike(old, articleId, {
                                  liked: data.liked,
                                  likeCount: data.likeCount
                              })
                )
            onSuccess(data)
        },
        onError
    })
    return { mutate, isPending, error }
}

// 보낸 댓글(글·답글 대상·내용)마다 작성 키를 기억한다(C-SP6).
// 서버가 댓글을 저장했는데 응답만 끊기면 화면은 실패로 보고 입력칸에 글이 남는다. 다시 누르면 예전에는
// 같은 댓글이 하나 더 생기고 글쓴이에게 알림도 두 번 갔다. 같은 키로 다시 보내면 서버가 처음 댓글을 돌려준다.
// 글쓰기 작성 키와 같게, 서버가 받았는지 모를 때(keepForRetry)만 남기고 성공이나 4xx 면 버린다.
const commentAttempts = new Map<string, string>()
const commentSignature = (articleId: number, comment: CommentPostRequest) =>
    JSON.stringify([
        articleId,
        comment.parentCommentId ?? null,
        comment.content
    ])

export const useCommentArticle = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: async ({
            articleId,
            comment
        }: {
            articleId: number
            comment: CommentPostRequest
        }) => {
            const sig = commentSignature(articleId, comment)
            let key = commentAttempts.get(sig)
            if (!key) {
                key = newIdempotencyKey()
                commentAttempts.set(sig, key)
            }
            try {
                await postArticleComment(articleId, comment, key)
            } catch (e) {
                if (!keepForRetry(e)) commentAttempts.delete(sig)
                throw e
            }
            commentAttempts.delete(sig)
        },
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useDeleteArticle = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: ({ articleId }: { articleId: number }) =>
            deleteArticle(articleId),
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useDeleteArticleComment = (
    onSuccess: () => void,
    onError: (e: Error) => void
) => {
    const { mutate, isPending, error } = useMutation({
        mutationFn: ({ commentId }: { commentId: number }) =>
            deleteArticleComment(commentId),
        onSuccess,
        onError
    })
    return { mutate, isPending, error }
}

export const useGetArticlesByMember = (memberId: number) => {
    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['articlesByMember', memberId],
        queryFn: () => getArticlesByMember(memberId),
        enabled: Number.isInteger(memberId) && memberId > 0
    })
    return { data: data, isLoading, error, refetch }
}
