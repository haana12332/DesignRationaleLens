import frameIcon from "@/assets/icon-frame.svg?raw"
import imageIcon from "@/assets/icon-image.svg?raw"
import textIcon from "@/assets/icon_text.svg?raw"
import vectorIcon from "@/assets/icon-vector.svg?raw"
import type { LayerIconKind, LayerType } from "@/domain/layerTree"
import { LAYER_LABEL_MAP, layerDisplayName, layerIconOf } from "@/domain/layerTree"

import * as styles from "./LayerIcon.css"

/** 文字色に合わせて塗るため、黒の塗りを currentColor に置き換える（アイコンはリポジトリ内の固定ファイル） */
const toCurrentColor = (svg: string) => svg.replace(/fill="black"/g, 'fill="currentColor"')

const ICON_SVG: Record<LayerIconKind, string> = {
    frame: toCurrentColor(frameIcon),
    text: toCurrentColor(textIcon),
    image: toCurrentColor(imageIcon),
    vector: toCurrentColor(vectorIcon),
}

const ICON_LABEL: Record<LayerIconKind, string> = {
    frame: "フレーム",
    text: "テキスト",
    image: "画像",
    vector: "ベクター",
}

type IconProps = {
    layer: LayerType
    /** SVG から判定したノードの種類（原子のアイコンを決める）。分からなければ省略 */
    nodeKind?: string | null
    /** 要素名。「image」を含むときは画像のアイコンにする */
    figmaId?: string
    /**
     * - "panel"（既定）: 16px の枠。レイヤーツリーなど小さい文字の一覧用
     * - "text": 周りの文字の大きさに合わせる（見出しなど）
     */
    size?: "panel" | "text"
}

/** レイヤー名の前に付けるアイコン。ホバーで層（ページ・有機体…）が分かる */
export function LayerIcon({ layer, nodeKind, figmaId, size = "panel" }: IconProps) {
    const kind = layerIconOf(layer, nodeKind, figmaId)
    const label = `${LAYER_LABEL_MAP[layer]}・${ICON_LABEL[kind]}`
    return (
        <span
            className={`${styles.icon} ${styles.iconSize[size]}`}
            role="img"
            aria-label={label}
            title={label}
            data-icon={kind}
            dangerouslySetInnerHTML={{ __html: ICON_SVG[kind] }}
        />
    )
}

type LabelProps = IconProps & {
    figmaId: string
    className?: string
}

/** アイコン + 接頭辞を取り除いたレイヤー名 */
export function LayerLabel({ figmaId, layer, nodeKind, size = "panel", className }: LabelProps) {
    const name = layerDisplayName(figmaId)
    return (
        <span className={`${styles.label} ${styles.labelSize[size]}${className ? ` ${className}` : ""}`} title={name}>
            <LayerIcon layer={layer} nodeKind={nodeKind} figmaId={figmaId} size={size} />
            <span className={styles.nameSize[size]}>{name}</span>
        </span>
    )
}
