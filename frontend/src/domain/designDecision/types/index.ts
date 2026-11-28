import { arrangement } from './arrangement'
import { childComposition } from './childComposition'
import { classOrTokenPurpose } from './classOrTokenPurpose'
import { classOrTokenReuse } from './classOrTokenReuse'
import { dataInput } from './dataInput'
import { dynamicProperty } from './dynamicProperty'
import { objectPurpose } from './objectPurpose'
import { state } from './state'
import { staticProperty } from './staticProperty'
import { stateTransition } from './stateTransition'
import { targetDevice } from './targetDevice'

export type { CornerRadiusValue, FillValue, PositionValue, SizeValue, StrokeValue, TextAlignValue } from './staticProperty'
export type { AnimationValue, ImpactScopeValue, ReturnStateValue, SourceHandlingValue } from './stateTransition'

/**
 * 設計時の判断型 11 種（表の # の順。#9 は欠番）。
 * #9 はオーバレイ設計（domain/overlay）として独立した設計種別にした。
 */
export const DESIGN_DECISION_TYPES = [
    staticProperty,
    childComposition,
    objectPurpose,
    dynamicProperty,
    stateTransition,
    arrangement,
    classOrTokenPurpose,
    classOrTokenReuse,
    state,
    dataInput,
    targetDevice,
] as const
