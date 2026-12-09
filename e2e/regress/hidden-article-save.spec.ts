// 고치는 사이 운영자가 글을 숨긴 경우(C-UX2c). 서버는 숨긴 글 고치기를 404 ARTICLE_HIDDEN 으로 막는다.
// 저장을 누르면 "삭제됐을 수 있어요" 대신 다시 불러와 숨김 안내와 이의 제기 버튼을 보인다.
import { expect, test } from '@playwright/test'
import { json, kstAfter, mockBackend, signIn } from './support'

const ARTICLE = 6
const SHOT = process.env.SHOT_DIR
// 캡처는 휴대폰 크기(390x844, 2배)로 남긴다
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })

test('고치는 사이 숨겨지면 저장 뒤 숨김 안내와 이의 제기 버튼', async ({
    page
}) => {
    let hidden = false
    const hiddenBody = { code: 'ARTICLE_HIDDEN', message: 'x' }
    await mockBackend(page.context(), async (route, { method, path }) => {
        if (path === `/api/v1/articles/${ARTICLE}` && method === 'PUT') {
            hidden = true
            return json(route, hiddenBody, 404)
        }
        if (path === `/api/v1/articles/${ARTICLE}` && method === 'GET') {
            if (hidden) return json(route, hiddenBody, 404)
            return json(route, {
                articleId: ARTICLE,
                authorId: 1,
                authorUsername: '김민준',
                imageUrl: 'http://cdn.regress.test/articles/1/a.jpg',
                mealDate: kstAfter(-60).slice(0, 10),
                mealTime: '12:00:00',
                restaurant: null,
                likeCount: 0,
                commentCount: 0,
                likedByMe: false,
                createdAt: kstAfter(-60),
                expiresAt: kstAfter(60 * 23),
                version: 1,
                editedAt: null,
                visibility: 'FRIENDS'
            })
        }
        if (path === `/api/v1/articles/${ARTICLE}/tags`) return json(route, [])
    })
    await signIn(page.context())
    await page.goto(`/post/${ARTICLE}/edit`)
    await page.getByRole('button', { name: /식사 시간 점심/ }).click()
    await page.getByRole('button', { name: '고친 내용 저장' }).click()
    // 바꾸기 전 앱은 폼에 "삭제됐을 수 있어요"를 띄운다. 둘 중 무엇이 뜨든 기다렸다가 캡처한다
    await page
        .getByRole('heading', {
            name: '내 밥 인증이 운영정책에 따라 숨겨졌어요'
        })
        .or(page.getByText(/삭제됐을 수 있어요/))
        .first()
        .waitFor()
    if (SHOT) await page.screenshot({ path: `${SHOT}/save-hidden.png` })
    await expect(
        page.getByRole('heading', {
            name: '내 밥 인증이 운영정책에 따라 숨겨졌어요'
        })
    ).toBeVisible()
    await expect(
        page.getByRole('link', { name: '이의 제기하기' })
    ).toHaveAttribute(
        'href',
        `/settings/inquiries/new?appeal=article-${ARTICLE}`
    )
    await expect(page.getByText(/삭제됐을 수 있어요/)).toHaveCount(0)
})
