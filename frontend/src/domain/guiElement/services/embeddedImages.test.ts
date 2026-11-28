import { describe, expect, it } from 'vitest'

import { findEmbeddedImages, imagesToShrink, replaceEmbeddedImages } from './embeddedImages'

const big = 'data:image/jpeg;base64,' + 'A'.repeat(500)
const small = 'data:image/png;base64,QUJD'
const svg = `<svg><defs>
<image id="a" width="1788" height="2400" xlink:href="${big}"/>
<image id="b" width="10" height="10" href="${small}"/>
<image id="c" width="1788" height="2400" xlink:href="${big}"/>
</defs></svg>`

describe('埋め込み画像', () => {
    it('data URL を種類つきで見つけ、同じものは 1 つにする', () => {
        expect(findEmbeddedImages(svg)).toEqual([
            { dataUrl: big, mimeType: 'image/jpeg' },
            { dataUrl: small, mimeType: 'image/png' },
        ])
    })

    it('しきい値より大きいものだけ縮小の対象にする', () => {
        expect(imagesToShrink(svg, 100).map((i) => i.mimeType)).toEqual(['image/jpeg'])
    })

    it('置き換えはすべての出現に効き、大きさの属性は変えない。大きくなるものは元のまま', () => {
        const shrunk = 'data:image/jpeg;base64,QQ=='
        const out = replaceEmbeddedImages(svg, new Map([[big, shrunk], [small, small + 'AAAA']]))
        expect(out.split(shrunk).length - 1).toBe(2)
        expect(out).toContain(small + '"')
        expect(out).toContain('width="1788" height="2400"')
        expect(out).not.toContain(big)
    })
})
