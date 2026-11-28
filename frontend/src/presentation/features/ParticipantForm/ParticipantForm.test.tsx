import { act } from "react"
import { createRoot } from "react-dom/client"
import type { Root } from "react-dom/client"
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest"

import { ParticipantForm } from "./ParticipantForm"

let container: HTMLDivElement
let root: Root

beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement("div")
    document.body.appendChild(container)
    root = createRoot(container)
})

afterEach(() => {
    act(() => root.unmount())
    container.remove()
})

function setValue(el: HTMLInputElement | HTMLSelectElement, value: string) {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype
    act(() => {
        Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value)
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? "change" : "input", { bubbles: true }))
    })
}

describe("被験者情報の入力欄", () => {
    test("すべて入力するまで登録できず、登録すると入力した情報が渡る", () => {
        const onSubmit = vi.fn()
        act(() => root.render(<ParticipantForm onSubmit={onSubmit} />))
        const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]')!
        const [id, affiliation] = Array.from(container.querySelectorAll<HTMLInputElement>('input:not([type])'))
        const years = container.querySelector<HTMLInputElement>('input[type="number"]')!

        setValue(id, " P01 ")
        setValue(affiliation, "A大学")
        setValue(container.querySelector("select")!, "修士1年")
        expect(submit.disabled).toBe(true)
        act(() => container.querySelectorAll<HTMLInputElement>('input[type="radio"]')[1].click())
        expect(submit.disabled).toBe(true)
        setValue(years, "1.5")
        expect(submit.disabled).toBe(false)

        act(() => submit.click())
        expect(onSubmit).toHaveBeenCalledWith("P01", {
            affiliation: "A大学",
            grade: "修士1年",
            hasDesignWorkExperience: false,
            uiDesignYears: 1.5,
        })
    })
})
