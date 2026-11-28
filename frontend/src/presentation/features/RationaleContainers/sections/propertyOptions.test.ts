import { describe, expect, it } from "vitest"

import { findRecordChoice } from "@/domain/designDecision"
import type { RecordChoice } from "@/domain/designDecision"

import { propertyHeading } from "./propertyOptions"

const choice = (code: string, target: "attribute" | "component" = "attribute") => findRecordChoice(code, target) as RecordChoice

describe("propertyHeading", () => {
    it("静的プロパティは、プロパティ名 + の調整", () => {
        expect(propertyHeading(choice("static_property"), ["width", "height"])).toBe("サイズの調整")
        expect(propertyHeading(choice("static_property"), ["x", "y"])).toBe("位置の調整")
        expect(propertyHeading(choice("static_property"), ["fill"])).toBe("塗りの調整")
        expect(propertyHeading(choice("static_property"), ["font_family", "font_size"])).toBe("テキストの調整")
    })

    it("余白は調整した方向で呼ぶ", () => {
        expect(propertyHeading(choice("static_property"), ["padding_top", "padding_bottom"])).toBe("上下の余白の調整")
        expect(propertyHeading(choice("static_property"), ["padding_left"])).toBe("左の余白の調整")
        expect(propertyHeading(choice("static_property"), ["padding_top", "padding_right", "padding_bottom", "padding_left"])).toBe("上下左右の余白の調整")
    })

    it("動的プロパティも同じ", () => {
        expect(propertyHeading(choice("dynamic_property"), ["visibility"])).toBe("表示条件の調整")
        expect(propertyHeading(choice("dynamic_property"), ["scroll_behavior"])).toBe("スクロール時の挙動の調整")
    })

    it("プロパティがわからない・ほかの判断型は判断型の名前のまま", () => {
        const s = choice("static_property")
        expect(propertyHeading(s, [])).toBe(s.label)
        const token = choice("class_or_token_purpose")
        expect(propertyHeading(token, ["class_or_token"])).toBe(token.label)
    })
})
