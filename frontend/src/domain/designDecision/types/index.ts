import { arrangement } from './arrangement'
import { dataInput } from './dataInput'
import { dynamicProperty } from './dynamicProperty'
import { objectCreation } from './objectCreation'
import { objectScope } from './objectScope'
import { stateDesign } from './stateDesign'
import { staticProperty } from './staticProperty'
import { stateTransition } from './stateTransition'
import { tokenClassDesign } from './tokenClassDesign'

export type { CornerRadiusValue, FillValue, PositionValue, SizeValue, StrokeValue, TextAlignValue } from './staticProperty'
export type { AnimationValue, ImpactScopeValue, ReturnStateValue, SourceHandlingValue } from './stateTransition'

/**
 * 設計時の判断型 9 種（表の # の順）。
 * 出典: スプレッドシート「[重要]設計時の判断型一覧」の「定義」シート
 * https://docs.google.com/spreadsheets/d/1nf_LYeaLQ4VHhnI06rQJsM_OjLkkYOLUOFiqCPj9sW0
 * どの層で起きるかは同じスプレッドシートの「一覧表」「集計表」。以前の 11 種からの付け替えは migrations/027。
 * オーバレイ設計は判断型ではなく、独立した設計種別（domain/overlay）。
 */
export const DESIGN_DECISION_TYPES = [
    objectCreation,
    objectScope,
    tokenClassDesign,
    staticProperty,
    dynamicProperty,
    arrangement,
    stateDesign,
    dataInput,
    stateTransition,
] as const
