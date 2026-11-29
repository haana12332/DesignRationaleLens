import type { DecisionTypeDefinition, RecordChoice, RecordSpec } from '@/domain/designDecision'

/*
 * オーバレイ設計の設計根拠の決まり。
 * オーバレイ設計は判断型ではないが、記録の画面（RationaleItem）を共通にするため、判断型と同じ形で持つ。
 * DB には determine_type = 'overlay' で保存する。
 */

export const OVERLAY_DESIGN_CODE = 'overlay'

const spec: RecordSpec = {
    places: [],
    label: 'オーバレイ設計',
    fields: [
        { key: 'comment', label: 'コメント', kind: 'text' },
        // 参考にした UI・検討したほかの案のスクリーンショットなど
        { key: 'images', label: '画像', kind: 'images' },
    ],
}

export const OVERLAY_DESIGN: DecisionTypeDefinition = {
    code: OVERLAY_DESIGN_CODE,
    order: 0,
    name: 'オーバレイ設計',
    // 判断型ではないので docs/domain.md の英語名はない。操作ログ（edit recod）にも出てこない
    englishName: 'overlayDesign',
    definition: 'メインの文脈（画面）を維持したまま、一時的に追加のレイヤー（情報・操作）を重ねて表示する設計',
    reviewQuestions: 'なぜ画面を切り替えずに重ねるのか？ いつ現れて、どうすれば閉じられるのか？',
    attributeTypes: [],
    record: { overlay: spec },
}

/** オーバレイ設計の設計根拠を記録・表示するときの決まり */
export const OVERLAY_RECORD_CHOICE: RecordChoice = {
    code: OVERLAY_DESIGN_CODE,
    target: 'overlay',
    label: spec.label!,
    spec,
    decision: OVERLAY_DESIGN,
}
