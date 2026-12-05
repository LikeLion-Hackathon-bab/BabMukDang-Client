import { describe, expect, it } from 'vitest'
import { routeTextByMatchType } from '@/components/features/onboarding/roomText'
import {
    announcementRouteDescriptionMap,
    announcementRouteTitleMap,
    invitationRouteDescriptionMap,
    invitationRouteTitleMap,
    invitationRouteVoteLimitMap
} from '@/constants/onboardingRoute'

// CQ-6: 대기실 머리말 문구를 고르는 순수 함수. 예전 getByMatchType 과 같은 값을 내야 한다
describe('routeTextByMatchType', () => {
    it('방 종류에 맞는 문구 표에서 주소 두 번째 조각으로 찾는다', () => {
        expect(
            routeTextByMatchType(
                'announcement',
                '/announcement/location/12',
                announcementRouteTitleMap,
                invitationRouteTitleMap
            )
        ).toBe('만날 장소를 더 구체화 해봐요.')
        expect(
            routeTextByMatchType(
                'invitation',
                '/invitation/location/12',
                announcementRouteTitleMap,
                invitationRouteTitleMap
            )
        ).toBe('만날 장소를 정해보아요.')
    })

    it('표에 없는 단계는 undefined', () => {
        // 공고방에는 날짜 단계 설명이 없다
        expect(
            routeTextByMatchType(
                'announcement',
                '/announcement/date/1',
                announcementRouteDescriptionMap,
                invitationRouteDescriptionMap
            )
        ).toBeUndefined()
        expect(
            routeTextByMatchType(
                'invitation',
                '/invitation',
                announcementRouteTitleMap,
                invitationRouteTitleMap
            )
        ).toBeUndefined()
        expect(
            routeTextByMatchType(
                'invitation',
                '/invitation/constructor/1',
                announcementRouteTitleMap,
                invitationRouteTitleMap
            )
        ).toBeUndefined()
    })

    it('투표 제한 문구도 같은 방식', () => {
        expect(
            routeTextByMatchType(
                'invitation',
                '/invitation/time/3',
                {},
                invitationRouteVoteLimitMap
            )
        ).toBe('여러 칸 고를 수 있어요')
    })
})
