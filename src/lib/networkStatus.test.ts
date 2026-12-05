import { afterEach, describe, expect, it } from 'vitest'
import { onlineManager } from '@tanstack/react-query'
import { pollWhileOnline } from './networkStatus'

describe('연결된 동안에만 폴링(PW-04)', () => {
    afterEach(() => onlineManager.setOnline(true))

    it('연결돼 있으면 주기를, 끊기면 false 를 준다', () => {
        const interval = pollWhileOnline(5000)
        onlineManager.setOnline(true)
        expect(interval()).toBe(5000)
        onlineManager.setOnline(false)
        expect(interval()).toBe(false)
    })
})
