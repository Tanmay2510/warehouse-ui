import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createUser,
  listUsers,
  setUserActive,
  setUserPassword,
  updateUser,
  userKeys,
  type CreateUserInput,
  type UpdateUserInput,
} from '../../api/users'

export function useUsers() {
  return useQuery({ queryKey: userKeys.list, queryFn: ({ signal }) => listUsers(signal) })
}

function useUserMutation<TInput, TResult>(fn: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: userKeys.list }),
  })
}

export const useCreateUser = () => useUserMutation((input: CreateUserInput) => createUser(input))
export const useUpdateUser = () => useUserMutation(({ id, ...input }: UpdateUserInput & { id: number }) => updateUser(id, input))
export const useSetPassword = () =>
  useUserMutation(({ id, password }: { id: number; password: string }) => setUserPassword(id, password))
export const useSetActive = () => useUserMutation(({ id, active }: { id: number; active: boolean }) => setUserActive(id, active))
