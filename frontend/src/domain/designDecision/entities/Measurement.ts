/**
 * メジャー（要素間の距離・要素の大きさの注釈）。設計根拠 1 件に付ける。
 * 研究者が設計根拠を編集するときに置き、レビュー者がその設計根拠にホバーするとキャンバス上に現れる。
 * 値（px）は保存せず、表示するときにレイヤーの位置から測る（デザインを差し替えても今の値が出る）。
 */
export type MeasurementAxis = 'horizontal' | 'vertical'

export type Measurement = {
    id: string
    /** 起点のレイヤー（LayerNode.id） */
    fromLayerNodeId: string
    /** 終点のレイヤー。null なら起点のレイヤー自身の幅・高さを測る */
    toLayerNodeId: string | null
    axis: MeasurementAxis
}

export const MEASUREMENT_AXIS_LABEL: Record<MeasurementAxis, string> = {
    horizontal: '横（左右の距離）',
    vertical: '縦（上下の距離）',
}
