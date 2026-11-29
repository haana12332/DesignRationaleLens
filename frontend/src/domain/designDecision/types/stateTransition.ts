import { defineAttributeType } from '../entities/AttributeType'
import type { ValueOf } from '../entities/AttributeValue'
import { v } from '../entities/AttributeValue'
import { defineDecisionType } from '../entities/DesignDecisionType'

/**
 * #9 状態遷移の設計判断（state_transition）
 * 操作によって起きる遷移先・アニメーション・遷移先の初期状態・戻ったときの状態・渡す値など、状態遷移の振る舞いすべてを決める判断。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」。一覧表では、状態遷移リンクで起きる（起点の選定・操作領域・遷移方法・トリガー・影響範囲・アニメーション・
 * 遷移先の初期状態・遷移元の扱い・戻ったときの状態）。
 * すべて遷移リンクの属性（研究者が入力）。
 */

// ---- 値の形（変えるときはここを書き換える） ----
const impactScope = v.object({ scope: v.oneOf(['self', 'others'] as const), affected_node_ids: v.array(v.uuid()) })
const animation = v.object({ type: v.string(), duration_ms: v.number({ min: 0 }) })
const sourceHandling = v.oneOf(['keep', 'discard'] as const)
const returnState = v.oneOf(['preserve', 'reset'] as const)

export type ImpactScopeValue = ValueOf<typeof impactScope>
export type AnimationValue = ValueOf<typeof animation>
export type SourceHandlingValue = ValueOf<typeof sourceHandling>
export type ReturnStateValue = ValueOf<typeof returnState>

const link = { owners: ['link'], nodeKinds: null, layerTypes: null, figmaOrigin: false } as const

export const stateTransition = defineDecisionType({
    code: 'state_transition',
    order: 9,
    name: '状態遷移の設計判断',
    englishName: 'stateTransitionDetermineType',
    definition: '操作によって起きる遷移先・アニメーション・遷移先の初期状態・戻ったときの状態・渡す値など、状態遷移の振る舞いすべてを決める判断',
    reviewQuestions: 'なぜその遷移の方法なのか？ この操作は他のどこに影響するのか？ 戻ってきたとき、どの状態が残っているのか？',
    attributeTypes: [
        defineAttributeType({ ...link, code: 'impact_scope', definition: '状態変化が及ぶ範囲', value: impactScope }),
        defineAttributeType({ ...link, code: 'animation', definition: '遷移のアニメーション', value: animation }),
        defineAttributeType({ ...link, code: 'initial_state', definition: '遷移先の初期状態', value: v.string() }),
        defineAttributeType({ ...link, code: 'source_handling', definition: '遷移元を残すか', value: sourceHandling }),
        defineAttributeType({ ...link, code: 'return_state', definition: '戻ったときに状態を保持するか', value: returnState }),
        defineAttributeType({ ...link, code: 'passed_values', definition: '遷移時に受け渡す値', value: v.array(v.string()) }),
    ],
    record: {
        link: { places: ['link'], label: '状態遷移', fields: [{ key: 'comment', label: 'コメント', kind: 'text' }] },
    },
})
