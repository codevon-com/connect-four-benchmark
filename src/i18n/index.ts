import { en } from './en'
export const messages = en
export const numbers = new Intl.NumberFormat(messages.locale, { maximumFractionDigits: 2 })
export const percentages = new Intl.NumberFormat(messages.locale, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
