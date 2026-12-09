// 운영자가 숨긴 내 글(C-UX2b). 서버가 글쓴이에게만 ARTICLE_HIDDEN 을 주면 글 화면과
// 고치기 화면 어디로 들어와도 같은 숨김 안내와 이의 제기 버튼을 보인다.
// 옛 서버(ARTICLE_NOT_FOUND)이고 숨김 알림도 모르면 지금처럼 없는 글 안내를 보인다.
import { expect, test, type Page } from '@playwright/test'
import { json, mockBackend, signIn } from './support'

const ARTICLE = 5

async function serveArticle(page: Page, code: string) {
    await mockBackend(page.context(), async (route, { path }) => {
        if (
            path === `/api/v1/articles/${ARTICLE}` ||
            path === `/api/v1/articles/${ARTICLE}/comments`
        )
            return json(route, { code, message: 'x' }, 404)
        // 태그 목록은 숨긴 글에도 답한다(서버 그대로)
        if (path === `/api/v1/articles/${ARTICLE}/tags`) return json(route, [])
    })
    await signIn(page.context())
}

const notice = (page: Page) =>
    page.getByRole('heading', {
        name: '내 밥 인증이 운영정책에 따라 숨겨졌어요'
    })

for (const where of ['', '/edit']) {
    test(`ARTICLE_HIDDEN 이면 /post/${ARTICLE}${where} 에서 숨김 안내와 이의 제기 버튼`, async ({
        page
    }) => {
        await serveArticle(page, 'ARTICLE_HIDDEN')
        await page.goto(`/post/${ARTICLE}${where}`)
        await expect(notice(page)).toBeVisible()
        await expect(
            page.getByRole('link', { name: '이의 제기하기' })
        ).toHaveAttribute(
            'href',
            `/settings/inquiries/new?appeal=article-${ARTICLE}`
        )
        await expect(page.getByText('밥 인증을 찾을 수 없어요')).toHaveCount(0)
    })

    test(`옛 서버 ARTICLE_NOT_FOUND 이고 숨김 알림이 없으면 /post/${ARTICLE}${where} 는 없는 글 안내`, async ({
        page
    }) => {
        await serveArticle(page, 'ARTICLE_NOT_FOUND')
        await page.goto(`/post/${ARTICLE}${where}`)
        await expect(page.getByText(/밥 인증을 찾을 수 없어요/)).toBeVisible()
        await expect(notice(page)).toHaveCount(0)
        await expect(
            page.getByRole('link', { name: '이의 제기하기' })
        ).toHaveCount(0)
    })
}
