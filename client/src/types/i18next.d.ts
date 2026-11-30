import 'i18next'
import type en from '../locales/en/common.json'

// Makes t('...') keys type-checked against the English locale:
// a typo like t('nav.hoem') is a compile error.
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'common'
    resources: { common: typeof en }
  }
}
