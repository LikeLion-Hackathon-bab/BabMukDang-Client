import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { Avatar } from './Avatar'
import { ProfileAvatar } from './ProfileAvatar'

afterEach(cleanup)

// 목록 사진은 화면 밖이면 늦게 받는다(C-CL1). 프로필 화면 맨 위 사진은 그대로 바로 받는다.
describe('Avatar loading(C-CL1)', () => {
    it('목록 사진(Avatar)은 lazy 로 받는다', () => {
        const { container } = render(
            <Avatar
                url="https://cdn.example/p.jpg"
                name="김민준"
            />
        )
        expect(container.querySelector('img')?.getAttribute('loading')).toBe(
            'lazy'
        )
    })

    it('프로필 사진(ProfileAvatar)은 loading 을 주지 않으면 바로 받는다', () => {
        const { container } = render(
            <ProfileAvatar src="https://cdn.example/p.jpg" />
        )
        expect(container.querySelector('img')?.hasAttribute('loading')).toBe(
            false
        )
    })
})
