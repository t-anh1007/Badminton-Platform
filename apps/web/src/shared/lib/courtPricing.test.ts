import { describe, expect, it } from 'vitest'
import { buildPricingRules, NO_PEAK, readPricing } from './courtPricing'

describe('courtPricing', () => {
  it('cả ngày một giá khi không có cao điểm', () => {
    expect(buildPricingRules([1], '08:00', '22:00', '100000', NO_PEAK)).toEqual([{ weekday: 1, startMinute: 480, endMinute: 1320, price: 100000 }])
  })
  it('tách ba khung khi có cao điểm và đọc lại đúng', () => {
    const rules = buildPricingRules([1, 2], '08:00', '22:00', '100000', { peakStart: '17:00', peakEnd: '21:00', peakPrice: '150000' })!
    expect(rules.filter((rule) => rule.weekday === 1)).toEqual([
      { weekday: 1, startMinute: 480, endMinute: 1020, price: 100000 },
      { weekday: 1, startMinute: 1020, endMinute: 1260, price: 150000 },
      { weekday: 1, startMinute: 1260, endMinute: 1320, price: 100000 },
    ])
    expect(readPricing(rules.map((rule) => ({ ...rule, price: String(rule.price) })))).toEqual({ hourlyPrice: '100000', peakStart: '17:00', peakEnd: '21:00', peakPrice: '150000' })
  })
  it('cao điểm sát giờ đóng còn hai khung, vẫn đọc lại đúng', () => {
    const rules = buildPricingRules([0], '08:00', '22:00', '90000', { peakStart: '18:00', peakEnd: '22:00', peakPrice: '120000' })!
    expect(rules).toHaveLength(2)
    expect(readPricing(rules.map((rule) => ({ ...rule, price: String(rule.price) })))).toMatchObject({ hourlyPrice: '90000', peakStart: '18:00', peakPrice: '120000' })
  })
  it('từ chối khung cao điểm ngoài giờ mở cửa hoặc thiếu giá', () => {
    expect(buildPricingRules([1], '08:00', '22:00', '100000', { peakStart: '07:00', peakEnd: '09:00', peakPrice: '150000' })).toBeNull()
    expect(buildPricingRules([1], '08:00', '22:00', '100000', { peakStart: '17:00', peakEnd: '21:00', peakPrice: '' })).toBeNull()
  })
})
