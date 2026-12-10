import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import type { NotificationItem } from '@/apis/notification'
import { appealPath, isMyHiddenArticle } from '@/lib/hiddenArticle'
import { buttonClass } from '@/components/shared/buttonStyle'

// 글을 불러오다 받은 오류가 운영자가 숨긴 내 글인지(C-UX2b).
// 서버 코드 ARTICLE_HIDDEN 을 먼저 보고, 옛 서버면 이미 받은 숨김 알림으로 판단한다.
export function useIsMyHiddenArticle(error: unknown, articleId: number) {
    const cache = useQueryClient()
    return isMyHiddenArticle(
        error,
        articleId,
        cache.getQueryData<NotificationItem[]>(['notifications', 'ALARM'])
    )
}

// 숨긴 내 글을 열었을 때 "없는 글" 대신 보이는 안내와 이의 제기 길(C-UX2).
// 글 화면과 고치기 화면이 같이 쓴다.
export function HiddenArticleNotice({ articleId }: { articleId: number }) {
    return (
        <div className="flex flex-col items-center gap-12 px-20 py-40 text-center">
            <h2 className="text-body1-semibold text-gray-8 break-keep">
                내 밥 인증이 운영정책에 따라 숨겨졌어요
            </h2>
            <p
                role="alert"
                className="text-body2-medium text-gray-6 break-keep">
                다른 사람에게는 보이지 않아요. 잘못된 조치라고 생각하면 이의를
                알려 주세요. 운영자가 다시 확인하고 답해 드려요.
            </p>
            <div className="flex flex-col items-center gap-8">
                <Link
                    to={appealPath(articleId)}
                    className={buttonClass({ color: 'dark' })}>
                    이의 제기하기
                </Link>
                <Link
                    to="/"
                    className={buttonClass({ color: 'weak' })}>
                    홈으로 가기
                </Link>
            </div>
        </div>
    )
}
