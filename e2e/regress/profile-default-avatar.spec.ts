// 사진이 없을 때 '내 밥그릇'은 주황 사람 아바타, '내 정보 수정'은 회색 원이 보여 서로 달랐다.
// 두 화면 모두 같은 기본 아바타(ProfileAvatar)를 쓴다. 내 밥그릇 쪽은 ProfileSection.test.tsx가 본다.
import { expect, test } from '@playwright/test'
import { mockBackend, signIn } from './support'

test('사진이 없으면 내 정보 수정도 앱 공통 기본 아바타를 보인다', async ({
    page
}) => {
    await mockBackend(page.context())
    await signIn(page.context())

    await page.goto('/profile-edit')
    const edit = page.getByRole('img', { name: '내 프로필 사진 없음' })
    await expect(edit).toBeVisible()
    await page.screenshot({ path: 'test-results/avatar-profile-edit.png' })

    // 내 밥그릇과 같은 그림(icon_profile_default.svg, 주황 원 배경)인지.
    // 기본 그림은 <img> 로 그린다(C-UI3): 파일 주소나 인라인 data 주소에 그 그림이 들어 있다
    const src = await edit.getAttribute('src')
    expect(decodeURIComponent(src ?? '')).toMatch(
        /icon_profile_default|#FFE2D9/i
    )
})
