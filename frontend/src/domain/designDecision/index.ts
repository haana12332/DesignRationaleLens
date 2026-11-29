/**
 * designDecision（GUI 属性と設計時の判断型）の窓口。
 * domain/designDecision の外からはこのファイル経由でのみ import する。
 *
 * 判断型 1 つにつき 1 ファイル（types/ 以下）。そのファイルに、判断型が付く属性と値の形も書く。
 * 値の形を変えるときは該当ファイルだけを直し、migrations の初期データも合わせる。
 */
export type { AttributeDraft, AttributeOrigin, AttributeOwner, DesignDecision, GuiAttribute } from './entities/Attribute'
export type { AttributeOwnerKind, AttributeTypeDefinition, NodeKind } from './entities/AttributeType'
export { NODE_KINDS } from './entities/AttributeType'
export type { JsonType, ParseResult, ValueOf, ValueSchema } from './entities/AttributeValue'
export type { DecisionTypeDefinition } from './entities/DesignDecisionType'
export * from './types'
export type { AttributeOwnerInfo, AttributeViolation } from './services/invariants'
export {
    ATTRIBUTE_TYPES,
    canAttachDecision,
    decisionTypesForAttribute,
    findAttributeType,
    findDecisionType,
    findDecisionTypeByEnglishName,
    validateAttribute,
} from './services/invariants'
export type { FigmaAttributeInput, LocalRect } from './services/figmaAttributes'
export { detectNodeKind, detectNodeKinds, extractFigmaAttributes, FIGMA_ATTRIBUTE_CODES } from './services/figmaAttributes'
export type { RecordField, RecordPlace, RecordSpec, RecordTarget } from './entities/DesignDecisionType'
export type { Rationale, RationaleFieldValue, RationaleImage, RationalePayload } from './entities/Rationale'
export type { RecordChoice, RecordView } from './services/recording'
export {
    emptyPayload,
    findRecordChoice,
    hasContent,
    IMAGES_FIELD,
    withImages,
    mainComment,
    mainTextField,
    normalizePayload,
    PROPERTIES_KEY,
    propertyChoices,
    recordableChoices,
    selectablePropertyChoices,
    SNAPSHOTS_KEY,
    TITLE_KEY,
    titleOf,
} from './services/recording'
export type { Measurement, MeasurementAxis } from './entities/Measurement'
export { MEASUREMENT_AXIS_LABEL } from './entities/Measurement'
export type { MeasurementGeometry, MeasurementGuide } from './services/measurement'
export { formatMeasurement, MEASUREMENTS_KEY, measurementGeometry, measurementsOf, withMeasurements } from './services/measurement'
export type { AutoLinkResult, TimelineTarget } from './services/timelineLink'
export {
    autoTargetForImport,
    choiceKey,
    commentKeyOf,
    commentOf,
    linkableChoices,
    payloadForChoice,
    specForCode,
} from './services/timelineLink'
export type { PropertyGroup } from './services/propertyGroups'
export { groupProperties, isAttributeUsed } from './services/propertyGroups'
