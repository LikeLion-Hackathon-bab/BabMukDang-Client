import { login } from '@/apis'
import { useEffect } from 'react'

export const useLogin = () => {
    useEffect(() => {
        const loginAsync = async () => {
            try {
                await login()
            } catch (error) {
                // 에러 처리
            }
        }
        loginAsync()
    }, [])
}
