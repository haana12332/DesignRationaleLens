/** guiElement の窓口。キャンバスに配置する要素に関するもの */
export type { GuiElement } from "./entities/GuiElement"
export { findEmbeddedImages, imagesToShrink, replaceEmbeddedImages, SHRINK_THRESHOLD_CHARS } from "./services/embeddedImages"
export type { EmbeddedImage } from "./services/embeddedImages"
export { containsPoint, findElementAt } from "./services/hitTest"
export { parseSvg } from "./services/svgParser"
export type { ParsedSvg, SvgParseResult } from "./services/svgParser"
export { clipRectOf, hideSvgLayers, isolateSvgLayer, layerContentSvg } from "./services/svgVisibility"
export { sanitizeSvg } from "./services/svgSanitizer"
