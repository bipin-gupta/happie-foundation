import { z } from 'zod'
import type { TFunction } from 'i18next'
import { translationsSchema, optionalTranslations, EMPTY_TRANSLATIONS } from '../../../utils/translationSchema'
import { isoToLocalInput, localInputToIso } from '../../../utils/dates'
import type { AdminEvent, EventInput } from '../../../types/admin'

export function createEventFormSchema(t: TFunction) {
  return z
    .object({
      title: translationsSchema(t, 200),
      description: translationsSchema(t, 10_000),
      location: translationsSchema(t, 300, { required: false }),
      startsAt: z.string().min(1, t('admin.events.errors.startRequired')),
      endsAt: z.string(),
    })
    .refine((v) => !v.endsAt || new Date(v.endsAt) >= new Date(v.startsAt), {
      path: ['endsAt'],
      message: t('admin.events.errors.endBeforeStart'),
    })
}

export type EventFormValues = z.output<ReturnType<typeof createEventFormSchema>>

export function eventToFormValues(event: AdminEvent | null): EventFormValues {
  return {
    title: event?.title ?? EMPTY_TRANSLATIONS,
    description: event?.description ?? EMPTY_TRANSLATIONS,
    location: event?.location ?? EMPTY_TRANSLATIONS,
    startsAt: isoToLocalInput(event?.startsAt),
    endsAt: isoToLocalInput(event?.endsAt),
  }
}

export function formValuesToInput(values: EventFormValues): EventInput {
  return {
    title: values.title,
    description: values.description,
    location: optionalTranslations(values.location),
    startsAt: localInputToIso(values.startsAt),
    endsAt: values.endsAt ? localInputToIso(values.endsAt) : null,
  }
}
