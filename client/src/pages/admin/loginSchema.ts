import { z } from 'zod'
import type { TFunction } from 'i18next'

/** Built with t() so validation messages are translated. */
export function createLoginSchema(t: TFunction) {
  return z.object({
    email: z
      .string()
      .trim()
      .min(1, t('admin.login.errors.emailRequired'))
      .pipe(z.email(t('admin.login.errors.emailInvalid'))),
    // No strength rules here: the login form must not reveal the password policy.
    password: z.string().min(1, t('admin.login.errors.passwordRequired')),
  })
}

export type LoginFormValues = z.output<ReturnType<typeof createLoginSchema>>
