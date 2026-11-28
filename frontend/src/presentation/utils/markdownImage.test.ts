import { describe, expect, test } from "vitest"

import { imageAltText, imageMarkdown, insertBlock, uploadingPlaceholder } from "./markdownImage"

describe("imageAltText", () => {
    test("拡張子を外し、Markdown を壊す文字を取り除く", () => {
        expect(imageAltText("画面[1].png")).toBe("画面 1")
        expect(imageAltText("a\\b\nc.jpeg")).toBe("a b c")
        expect(imageAltText(".png")).toBe("画像")
        expect(imageAltText("")).toBe("画像")
    })
})

describe("imageMarkdown", () => {
    test("![代替テキスト](URL) を作る", () => {
        expect(imageMarkdown("トップ画面.png", "/api/requirement-images/abc")).toBe("![トップ画面](/api/requirement-images/abc)")
    })
})

describe("insertBlock", () => {
    test("空の文書にはそのまま入れる", () => {
        expect(insertBlock("", 0, 0, "IMG")).toEqual({ text: "IMG", cursor: 3 })
    })

    test("行の途中に入れるときは前後を空行で区切る", () => {
        const r = insertBlock("abcdef", 3, 3, "IMG")
        expect(r.text).toBe("abc\n\nIMG\n\ndef")
        expect(r.text.slice(0, r.cursor)).toBe("abc\n\nIMG")
    })

    test("すでに改行があるときは足りない分だけ足す", () => {
        expect(insertBlock("abc\n", 4, 4, "IMG").text).toBe("abc\n\nIMG")
        expect(insertBlock("abc\n\n\n\ndef", 5, 5, "IMG").text).toBe("abc\n\nIMG\n\ndef")
        expect(insertBlock("abc\ndef", 4, 4, "IMG").text).toBe("abc\n\nIMG\n\ndef")
    })

    test("選択範囲は置き換える", () => {
        expect(insertBlock("abcXYZdef", 3, 6, "IMG").text).toBe("abc\n\nIMG\n\ndef")
    })
})

describe("uploadingPlaceholder", () => {
    test("番号で区別できる", () => {
        expect(uploadingPlaceholder(1, "a.png")).not.toBe(uploadingPlaceholder(2, "a.png"))
    })
})
