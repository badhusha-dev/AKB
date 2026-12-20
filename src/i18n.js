import { createI18n } from 'vue-i18n'
import en from './locales/en.json' with { type: 'json' }
import ta from './locales/ta.json' with { type: 'json' }
import { readPreference, savePreference } from './utils/experience.js'
const preference = readPreference('language', 'en')
export const i18n = createI18n({
  legacy: false, locale: preference === 'ta' ? 'ta' : 'en', fallbackLocale: 'en',
  messageResolver: (messages, key) => key.startsWith("copy.") ? messages.copy?.[key.slice(5)] ?? null : null,
  messages: { en, ta }, missingWarn: false, fallbackWarn: false,
})
export const tr = (text, values = {}) => i18n.global.t('copy.' + text, values, { default: text })
export const customerLocale = () => i18n.global.locale.value === 'ta' ? 'ta-IN' : 'en-IN'
export function setLanguage(value) {
  i18n.global.locale.value = value
  document.documentElement.lang = value === 'ta' ? 'ta-IN' : 'en-IN'
  savePreference('language', value)
}
export function localized(item, field = 'name') {
  const original = item[field] || ''
  return i18n.global.locale.value === 'ta' ? item[field + '_ta'] || tr(original) : original
}
