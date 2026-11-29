import { useEffect } from "react"

import type { GuiElement } from "@/domain/guiElement"
import { ZoomCanvas } from "@/presentation/components/ZoomCanvas"
import type { ZoomRect } from "@/presentation/components/ZoomCanvas"
import { releaseSvgObjectUrl, retainSvgObjectUrl, svgObjectUrl } from "@/presentation/utils/svgObjectUrl"

type Props = {
    /** 状態のコンポーネントがあるページ（GUI 成果物） */
    element: GuiElement
    /** 状態のコンポーネントの位置（ページの中の座標）。最初はここを中心に映す */
    focus: ZoomRect | null
    /** 見出し（拡大表示のタイトル・読み上げ用） */
    label: string
}

/**
 * SVG 文字列の表示用 URL。同じページの SVG なら、ほかの小さなキャンバスと同じ URL を使い回す。
 * 破棄は使う人がいなくなってから少し後（StrictMode の effect の 2 回実行で壊れないように）
 */
function useSvgUrl(svg: string | undefined): string | null {
    const url = svg ? svgObjectUrl(svg) : null
    useEffect(() => {
        if (!svg) return
        retainSvgObjectUrl(svg)
        return () => releaseSvgObjectUrl(svg)
    }, [svg])
    return url
}

/** 状態のコンポーネントを、そのページの中で映す小さなキャンバス */
export function StateCanvas({ element, focus, label }: Props) {
    const url = useSvgUrl(element.svgContent)
    return (
        <ZoomCanvas
            src={url}
            width={element.width}
            height={element.height}
            focus={focus}
            label={label}
            expandLogId={`state-canvas-expand:${label}`}
        />
    )
}
