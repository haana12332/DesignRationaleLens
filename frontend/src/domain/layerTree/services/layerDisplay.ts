import type { LayerType } from '../entities/LayerNode'

/** レイヤー名の前に付けるアイコンの種類 */
export type LayerIconKind = 'frame' | 'text' | 'image' | 'vector'

/** Atomic Design の接頭辞（P_ T_ O_ M_ A_）。layerParser の判定と同じ形 */
const PREFIX_PATTERN = /^(P|T|O|M|A)_(?=[A-Za-z0-9_])/

/**
 * 画面に出すレイヤー名。Atomic Design の接頭辞を取り除く（例: "O_ProductCard" → "ProductCard"）。
 * データ（figmaId）はそのまま持ち、SVG の要素を探すときは接頭辞つきの figmaId を使う。
 */
export function layerDisplayName(figmaId: string): string {
    const name = figmaId.replace(PREFIX_PATTERN, '')
    return name === '' ? figmaId : name
}

/**
 * レイヤー名の前に付けるアイコン。上から順に当てはめる。
 * - 要素名に「image」を含む（大文字・小文字は問わない。例: A_ProductImage, O_image_gallery）→ 画像
 * - ページ・テンプレート・有機体・分子 → フレーム
 * - 原子 → テキストならテキスト、画像なら画像、それ以外（図形・線・複数の図形）はベクター
 *
 * @param nodeKind SVG から判定したノードの種類（detectNodeKinds）。分からなければ省略
 * @param figmaId  要素名（接頭辞つきでもなしでもよい）
 */
export function layerIconOf(layer: LayerType, nodeKind?: string | null, figmaId?: string): LayerIconKind {
    if (figmaId && /image/i.test(figmaId)) return 'image'
    if (layer !== 'atom') return 'frame'
    if (nodeKind === 'text') return 'text'
    if (nodeKind === 'image') return 'image'
    return 'vector'
}
