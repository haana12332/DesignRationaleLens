import type { GuiElement } from "@/domain/guiElement"

/** GUI 成果物とコンテナの間隔（キャンバス座標の px） */
export const RATIONALE_CONTAINER_GAP = 100
/** コンテナの幅（キャンバス座標の px） */
export const RATIONALE_CONTAINER_WIDTH = 450

export type ContainerSide = "left" | "right"

export type ContainerRect = { side: ContainerSide; x: number; y: number; width: number; height: number }

/** コンテナの最初の高さ（中身を測るまでの仮の値。表示後は中身の高さに合わせる） */
export const MIN_CONTAINER_HEIGHT = 200

/**
 * GUI 成果物の左右に置くコンテナの位置と大きさ。
 * 左右に GAP だけ離し、上端は選択中のコンポーネントの上端にそろえる（縦に長い画面でも真横に出す）。
 * コンポーネントを渡さなければ成果物の上端にそろえる。
 */
export function rationaleContainerRects(
    element: Pick<GuiElement, "x" | "y" | "width" | "height">,
    component?: { y: number } | null,
): ContainerRect[] {
    const { x, width } = element
    const y = component?.y ?? element.y
    const height = Math.max(MIN_CONTAINER_HEIGHT, element.y + element.height - y)
    return [
        { side: "left", x: x - RATIONALE_CONTAINER_GAP - RATIONALE_CONTAINER_WIDTH, y, width: RATIONALE_CONTAINER_WIDTH, height },
        { side: "right", x: x + width + RATIONALE_CONTAINER_GAP, y, width: RATIONALE_CONTAINER_WIDTH, height },
    ]
}

/** リンク線用コンテナの高さ（キャンバス座標の px）。設計根拠を入力するので広めに取る（中はスクロール） */
export const LINK_CONTAINER_HEIGHT = 460
/** リンク線（の中点）とコンテナの間隔 */
export const LINK_CONTAINER_OFFSET = 24

/** リンク線用コンテナ。線の中点（anchor）の真下に、横方向は中央合わせで置く */
export function linkContainerRect(anchor: { x: number; y: number }): Omit<ContainerRect, "side"> {
    return {
        x: anchor.x - RATIONALE_CONTAINER_WIDTH / 2,
        y: anchor.y + LINK_CONTAINER_OFFSET,
        width: RATIONALE_CONTAINER_WIDTH,
        height: LINK_CONTAINER_HEIGHT,
    }
}
