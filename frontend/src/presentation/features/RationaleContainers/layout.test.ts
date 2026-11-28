import { describe, expect, it } from "vitest"

import {
    LINK_CONTAINER_HEIGHT,
    LINK_CONTAINER_OFFSET,
    RATIONALE_CONTAINER_GAP as GAP,
    RATIONALE_CONTAINER_WIDTH as W,
    linkContainerRect,
    MIN_CONTAINER_HEIGHT,
    rationaleContainerRects,
} from "./layout"

describe("rationaleContainerRects", () => {
    it("成果物の左右に GAP だけ離し、フレームと同じ高さで置く", () => {
        const [left, right] = rationaleContainerRects({ x: 1000, y: 200, width: 390, height: 844 })
        expect(left).toEqual({ side: "left", x: 1000 - GAP - W, y: 200, width: W, height: 844 })
        expect(right).toEqual({ side: "right", x: 1000 + 390 + GAP, y: 200, width: W, height: 844 })
    })

    it("コンポーネントを渡すと、上端をそのコンポーネントにそろえる（縦に長い画面でも真横に出す）", () => {
        const [left, right] = rationaleContainerRects({ x: 1000, y: 200, width: 402, height: 4751 }, { y: 200 + 3900 })
        expect(left.y).toBe(4100)
        expect(right.y).toBe(4100)
        expect(left.height).toBe(200 + 4751 - 4100)
        // 下端の近くでも最低の高さは取る
        expect(rationaleContainerRects({ x: 0, y: 0, width: 10, height: 100 }, { y: 95 })[0].height).toBe(MIN_CONTAINER_HEIGHT)
    })
})

describe("linkContainerRect", () => {
    it("線の中点の真下に、横は中央合わせで置く", () => {
        expect(linkContainerRect({ x: 500, y: 300 })).toEqual({
            x: 500 - W / 2,
            y: 300 + LINK_CONTAINER_OFFSET,
            width: W,
            height: LINK_CONTAINER_HEIGHT,
        })
    })
})
