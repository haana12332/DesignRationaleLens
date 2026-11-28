import { describe, expect, it } from 'vitest'

import { isRationaleViewAvailable, toRationaleView } from './project'

describe('設計根拠の表示方法', () => {
    it('API の値を表示方法にする。ない・不正な値は構造ベース', () => {
        expect(toRationaleView('structure')).toBe('structure')
        expect(toRationaleView('timeline')).toBe('timeline')
        expect(toRationaleView(undefined)).toBe('structure')
        expect(toRationaleView('graph')).toBe('structure')
    })

    it('構造ベース・時系列ベースともに使える', () => {
        expect(isRationaleViewAvailable('structure')).toBe(true)
        expect(isRationaleViewAvailable('timeline')).toBe(true)
    })
})
