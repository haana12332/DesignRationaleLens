import type { Point } from "@/domain/canvas"
import type { GuiElement } from "@/domain/guiElement"
import { findElementAt, parseSvg, sanitizeSvg } from "@/domain/guiElement"

/*
 * キャンバス上の要素に関するユースケース。外部には依存しない。
 */

/** キャンバス座標の point にある要素の id を返す（なければ null） */
export function selectElementAt(elements: readonly GuiElement[], point: Point): string | null {
    return findElementAt(elements, point)?.id ?? null
}

export type PasteResult = { ok: true; element: GuiElement } | { ok: false; error: string }

/**
 * クリップボードから貼り付けられた SVG 文字列を受け取り、GuiElement を生成する。
 * 検証 → サニタイズ → 要素生成の順に処理する。
 */
export function pasteGuiArtifact(rawSvg: string, existingCount: number): PasteResult {
    const parseResult = parseSvg(rawSvg)
    if (!parseResult.ok) return { ok: false, error: parseResult.error }

    const { width, height } = parseResult.parsed
    const svgContent = sanitizeSvg(rawSvg)

    // 複数貼り付けたとき重ならないよう、少しずつずらす
    const offset = existingCount * 20

    const element: GuiElement = {
        id: crypto.randomUUID(),
        name: extractName(rawSvg),
        x: offset,
        y: offset,
        width,
        height,
        svgContent,
        rawSvgContent: rawSvg,
    }

    return { ok: true, element }
}

/** SVG 内の最初の層ノードの id（最上位の層。P_ とは限らない）を名前として使う。なければデフォルト名 */
function extractName(svgString: string): string {
    const match = svgString.match(/\bid="([PTOMA]_[A-Za-z0-9_]+)"/)
    return match?.[1] ?? "GUI成果物"
}

/**
 * DB から取得した保存済みデータを GuiElement に復元する。
 * rawSvg のパースに失敗した場合は null を返す。
 */
export function restoreGuiArtifact(saved: {
    id: string
    name: string
    rawSvg: string
    canvasX: number
    canvasY: number
}): GuiElement | null {
    const parseResult = parseSvg(saved.rawSvg)
    if (!parseResult.ok) return null

    const { width, height } = parseResult.parsed
    const svgContent = sanitizeSvg(saved.rawSvg)

    return {
        id: saved.id,
        name: saved.name,
        x: saved.canvasX,
        y: saved.canvasY,
        width,
        height,
        svgContent,
        rawSvgContent: saved.rawSvg,
    }
}

/** 要素のユースケース一覧 **/
export const guiElementUseCases = {
    selectElementAt,
    pasteGuiArtifact,
    restoreGuiArtifact,
}

/** presentation 層はこの型だけに依存する */
export type GuiElementUseCases = typeof guiElementUseCases
