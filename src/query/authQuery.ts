import { refresh } from '@/apis'
import { useMutation } from '@tanstack/react-query'

export const useRefreshToken = (
    onSuccess: () => void,
    onError: (error: Error) => void,
    onSettled: () => void
) => {
    return useMutation({
        mutationFn: refresh,
        onSuccess,
        onError,
        onSettled
    })
}
