import { useState } from "react"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import { LAYER_LABEL_MAP, layerDisplayName } from "@/domain/layerTree"
import type { Overlay } from "@/domain/overlay"
import type {
    LayerPinMode, PageSettings, ScreenTransition, ScreenTransitionAction, ScrollDirection, TransitionAnimation, TransitionKind,
} from "@/domain/prototype"
import {
    ACTION_LABEL, ANIMATION_LABEL, LAYER_PIN_MODE_LABEL, layerPinMode, layerScrollDirection, resolveViewportSize,
    SCROLL_DIRECTION_LABEL, stickyKeepAfterStuck, TRANSITION_KIND_LABEL, VIEWPORT_PRESETS,
} from "@/domain/prototype"
import { buildPageLabels, pageLayerOptions } from "./options"
import { OverlaySettings } from "./OverlaySettings"
import * as styles from "./PrototypePanel.css"

type Props = {
    selectedNode: LayerNode | null
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    /** 選択中レイヤーが属するページの設定 */
    pageSettings: PageSettings | null
    /** 選択中レイヤーの画面遷移 */
    transition: ScreenTransition | null
    /** 選択中レイヤーのオーバレイ */
    overlay: Overlay | null
    onUpdatePageSettings: (artifactId: string, patch: Partial<Omit<PageSettings, "artifactId">>) => void
    /** スクロール時の位置（一緒にスクロール / 常に固定 / 端に来たら固定）。keepAfterStuck を省くと今の設定のまま */
    onSetLayerPinMode: (artifactId: string, layerNodeId: string, mode: LayerPinMode, keepAfterStuck?: boolean) => void
    /** コンポーネントをそれだけでスクロールさせる（'none' で外す） */
    onSetLayerScroll: (artifactId: string, layerNodeId: string, direction: ScrollDirection) => void
    onSetScreenTransition: (transition: ScreenTransition) => void
    onClearScreenTransition: (layerNodeId: string) => void
    onSetOverlay: (overlay: Overlay) => void
    onClearOverlay: (layerNodeId: string) => void
    onPreview: (artifactId: string) => void
}

/**
 * 数値入力。入力中は保存せず、フォーカスを外したとき・Enter で確定する。空欄は null。
 * 外から value が変わったときは呼び出し側の key で作り直して入力欄を合わせる。
 */
function SizeInput({ value, placeholder, onCommit }: { value: number | null; placeholder: number; onCommit: (v: number | null) => void }) {
    const [draft, setDraft] = useState(value === null ? "" : String(value))

    function commit() {
        const trimmed = draft.trim()
        if (trimmed === "") {
            if (value !== null) onCommit(null)
            return
        }
        const n = Number(trimmed)
        if (!Number.isFinite(n) || n <= 0) {
            setDraft(value === null ? "" : String(value)) // 不正な値は元に戻す
            return
        }
        const rounded = Math.round(n)
        if (rounded !== value) onCommit(rounded)
    }

    return (
        <input
            className={styles.numberInput}
            inputMode="numeric"
            value={draft}
            placeholder={String(Math.round(placeholder))}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }}
        />
    )
}

/**
 * プロトタイプパネル（プロトタイプモードの右サイドバー）。
 * - 選択中レイヤーのクリック時の動作：画面遷移（ページ移動・戻る・スクロール）かオーバレイ（重ねる UI と 4 つの属性）
 * - ページの表示枠サイズとスクロール方向、スクロール時に固定するレイヤー
 */
export function PrototypePanel({
    selectedNode, elements, layerNodes, pageSettings, transition, overlay,
    onUpdatePageSettings, onSetLayerPinMode, onSetLayerScroll, onSetScreenTransition, onClearScreenTransition, onSetOverlay, onClearOverlay, onPreview,
}: Props) {
    if (!selectedNode || !pageSettings) {
        return (
            <aside className={styles.panel}>
                <div className={styles.header}>
                    <div className={styles.headerName}>プロトタイプ</div>
                </div>
                <p className={styles.emptyHint}>
                    キャンバスでレイヤーを選択すると、クリックしたときの画面遷移・オーバレイ・スクロールを設定できます。
                    <br /><br />
                    ページ（P_）を選択すると、プレビュー時の表示枠の大きさとスクロール方向を設定できます。
                </p>
            </aside>
        )
    }

    const node = selectedNode
    const page = elements.find((e) => e.id === node.svgId)
    if (!page) return null
    const pageLabels = buildPageLabels(elements)
    // オーバレイを重ねる画面（この画面）の表示枠。プレビューと同じく、決めていなければページの大きさ
    const overlayViewport = pageSettings ? resolveViewportSize(pageSettings, page) : { width: page.width, height: page.height }
    const isPage = node.layer === "page"
    const pinMode = layerPinMode(pageSettings, node.id)
    const stickyKeep = stickyKeepAfterStuck(pageSettings, node.id)
    const layerScroll = layerScrollDirection(pageSettings, node.id)

    const kind: TransitionKind | null = transition ? "screen" : overlay ? "overlay" : null

    function setScreenAction(action: ScreenTransitionAction) {
        const otherPage = elements.find((e) => e.id !== node.svgId) ?? page!
        const firstOtherLayer = pageLayerOptions(layerNodes, node.svgId).find((o) => o.id !== node.id)
        onSetScreenTransition({
            sourceLayerNodeId: node.id,
            trigger: "click",
            action,
            destinationArtifactId: transition?.destinationArtifactId ?? otherPage.id,
            destinationLayerNodeId: transition?.destinationLayerNodeId ?? firstOtherLayer?.id ?? null,
            animation: transition?.animation ?? "instant",
        })
    }

    /** 遷移の種類を切り替える（画面遷移とオーバレイは同じレイヤーに 1 つだけ） */
    function handleKindChange(value: TransitionKind | "") {
        if (value === kind) return
        if (value === "") {
            if (transition) onClearScreenTransition(node.id)
            if (overlay) onClearOverlay(node.id)
            return
        }
        if (value === "screen") {
            setScreenAction("navigate")
            return
        }
        // オーバレイ：重ねる UI は、自分の画面以外の最初の成果物から始める
        const ui = elements.find((e) => e.id !== node.svgId)
        if (!ui) return
        onSetOverlay({
            id: crypto.randomUUID(),
            name: ui.name,
            screenArtifactId: node.svgId,
            overlayArtifactId: ui.id,
            sourceLayerNodeId: node.id,
            trigger: { type: "user_action", detail: "" },
            appearance: "fade_in",
            position: { type: "center" },
            contextPreserved: true,
            dismiss: [{ type: "outside_click" }],
            closeLayerNodeId: null,
        })
    }

    function update(patch: Partial<ScreenTransition>) {
        if (transition) onSetScreenTransition({ ...transition, ...patch })
    }

    const canOverlay = elements.some((e) => e.id !== node.svgId)

    const presetValue =
        pageSettings.viewportWidth === null && pageSettings.viewportHeight === null
            ? "page"
            : VIEWPORT_PRESETS.find((p) => p.width === pageSettings.viewportWidth && p.height === pageSettings.viewportHeight)?.label ?? "custom"

    const viewportHeight = pageSettings.viewportHeight ?? page.height
    const viewportWidth = pageSettings.viewportWidth ?? page.width
    const overflowsY = page.height > viewportHeight
    const overflowsX = page.width > viewportWidth

    return (
        <aside className={styles.panel}>
            <div className={styles.header}>
                <div className={styles.headerLabel}>{LAYER_LABEL_MAP[node.layer]}</div>
                <div className={styles.headerName} title={layerDisplayName(node.figmaId)}>{layerDisplayName(node.figmaId)}</div>
            </div>

            {/* クリック時の動作：画面遷移かオーバレイ */}
            <section className={styles.section}>
                <div className={styles.sectionTitle}>クリック時の動作</div>
                <div className={styles.row}>
                    <span className={styles.fieldLabel}>遷移の種類</span>
                    <select
                        className={styles.select}
                        value={kind ?? ""}
                        onChange={(e) => handleKindChange(e.target.value as TransitionKind | "")}
                        aria-label="遷移の種類"
                    >
                        <option value="">なし</option>
                        <option value="screen">{TRANSITION_KIND_LABEL.screen}</option>
                        <option value="overlay" disabled={!canOverlay}>
                            {TRANSITION_KIND_LABEL.overlay}{canOverlay ? "" : "（重ねる UI を Import してください）"}
                        </option>
                    </select>
                </div>

                {transition && (
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>動作</span>
                        <select
                            className={styles.select}
                            value={transition.action}
                            onChange={(e) => setScreenAction(e.target.value as ScreenTransitionAction)}
                        >
                            {(Object.keys(ACTION_LABEL) as ScreenTransitionAction[]).map((a) => (
                                <option key={a} value={a}>{ACTION_LABEL[a]}</option>
                            ))}
                        </select>
                    </div>
                )}

                {transition?.action === "navigate" && (
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>移動先</span>
                        <select
                            className={styles.select}
                            value={transition.destinationArtifactId ?? ""}
                            onChange={(e) => update({ destinationArtifactId: e.target.value })}
                        >
                            {elements.map((el) => (
                                <option key={el.id} value={el.id}>
                                    {pageLabels.get(el.id)}{el.id === node.svgId ? "（このページ）" : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {transition?.action === "scroll_to" && (
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>スクロール先</span>
                        <select
                            className={styles.select}
                            value={transition.destinationLayerNodeId ?? ""}
                            onChange={(e) => update({ destinationLayerNodeId: e.target.value })}
                        >
                            {pageLayerOptions(layerNodes, node.svgId).map((o) => (
                                <option key={o.id} value={o.id}>{o.label}</option>
                            ))}
                        </select>
                    </div>
                )}

                {(transition?.action === "navigate" || transition?.action === "back") && (
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>アニメ</span>
                        <select
                            className={styles.select}
                            value={transition.animation}
                            onChange={(e) => update({ animation: e.target.value as TransitionAnimation })}
                        >
                            {(Object.keys(ANIMATION_LABEL) as TransitionAnimation[]).map((t) => (
                                <option key={t} value={t}>{ANIMATION_LABEL[t]}</option>
                            ))}
                        </select>
                    </div>
                )}

                {transition?.action === "back" && (
                    <p className={styles.hint}>「即時」のときは、来たときと逆向きのアニメーションで戻ります。</p>
                )}

                {overlay && (
                    <OverlaySettings
                        overlay={overlay}
                        node={node}
                        elements={elements}
                        layerNodes={layerNodes}
                        pageLabels={pageLabels}
                        viewport={overlayViewport}
                        onChange={onSetOverlay}
                    />
                )}

                {kind && (
                    <button className={styles.removeButton} onClick={() => handleKindChange("")}>
                        {kind === "screen" ? "画面遷移を削除" : "オーバレイを削除"}
                    </button>
                )}
            </section>

            {/* スクロール時の固定（ページ以外） */}
            {!isPage && (
                <section className={styles.section}>
                    <div className={styles.sectionTitle}>スクロール時の動作</div>
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>位置</span>
                        <select
                            className={styles.select}
                            aria-label="スクロール時の位置"
                            value={pinMode}
                            onChange={(e) => onSetLayerPinMode(node.svgId, node.id, e.target.value as LayerPinMode)}
                        >
                            {(Object.keys(LAYER_PIN_MODE_LABEL) as LayerPinMode[]).map((m) => (
                                <option key={m} value={m}>{LAYER_PIN_MODE_LABEL[m]}</option>
                            ))}
                        </select>
                    </div>
                    {pinMode === "fixed" && (
                        <p className={styles.hint}>ページの上半分にあれば上端に、下半分にあれば表示枠の下端に固定されます。</p>
                    )}
                    {(pinMode === "sticky_bottom" || pinMode === "sticky_top") && (
                        <>
                            <label className={styles.checkboxRow}>
                                <input
                                    type="checkbox"
                                    checked={stickyKeep ?? true}
                                    onChange={(e) => onSetLayerPinMode(node.svgId, node.id, pinMode, e.target.checked)}
                                />
                                一度固定したら、スクロールで戻っても固定したままにする
                            </label>
                            <p className={styles.hint}>
                                {pinMode === "sticky_bottom"
                                    ? "最初はほかの要素と一緒にスクロールし、スクロールしてこのレイヤーが表示枠の下端に来たら、そこで止まります（例: 商品詳細の「カートに入れる」ボタン）。最初は表示枠より下に置いてください。"
                                    : "最初はほかの要素と一緒にスクロールし、スクロールしてこのレイヤーが表示枠の上端（固定ヘッダーの下）に来たら、そこで止まります（例: 見出し・タブ）。"}
                            </p>
                        </>
                    )}
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>中身</span>
                        <select
                            className={styles.select}
                            aria-label="コンポーネントのスクロール"
                            value={layerScroll}
                            onChange={(e) => onSetLayerScroll(node.svgId, node.id, e.target.value as ScrollDirection)}
                        >
                            {(Object.keys(SCROLL_DIRECTION_LABEL) as ScrollDirection[]).map((d) => (
                                <option key={d} value={d}>{SCROLL_DIRECTION_LABEL[d]}</option>
                            ))}
                        </select>
                    </div>
                    <p className={styles.hint}>
                        このコンポーネントの中だけをスクロールします（横に並んだカードなど）。
                        縦横スクロールでは、プレビューでマウスを動かした向きにスクロールします。
                    </p>
                </section>
            )}

            {/* ページの表示枠・スクロール方向 */}
            {isPage && (
                <section className={styles.section}>
                    <div className={styles.sectionTitle}>表示枠とスクロール</div>
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>端末</span>
                        <select
                            className={styles.select}
                            value={presetValue}
                            onChange={(e) => {
                                if (e.target.value === "page") {
                                    onUpdatePageSettings(page.id, { viewportWidth: null, viewportHeight: null })
                                    return
                                }
                                const preset = VIEWPORT_PRESETS.find((p) => p.label === e.target.value)
                                if (preset) onUpdatePageSettings(page.id, { viewportWidth: preset.width, viewportHeight: preset.height })
                            }}
                        >
                            <option value="page">ページに合わせる</option>
                            {VIEWPORT_PRESETS.map((p) => (
                                <option key={p.label} value={p.label}>{p.label}（{p.width}×{p.height}）</option>
                            ))}
                            {presetValue === "custom" && <option value="custom">カスタム</option>}
                        </select>
                    </div>
                    <div className={styles.sizeRow}>
                        <label className={styles.sizeField}>
                            <span className={styles.sizeAxis}>W</span>
                            <SizeInput
                                key={`w-${page.id}-${pageSettings.viewportWidth}`}
                                value={pageSettings.viewportWidth}
                                placeholder={page.width}
                                onCommit={(v) => onUpdatePageSettings(page.id, { viewportWidth: v })}
                            />
                        </label>
                        <label className={styles.sizeField}>
                            <span className={styles.sizeAxis}>H</span>
                            <SizeInput
                                key={`h-${page.id}-${pageSettings.viewportHeight}`}
                                value={pageSettings.viewportHeight}
                                placeholder={page.height}
                                onCommit={(v) => onUpdatePageSettings(page.id, { viewportHeight: v })}
                            />
                        </label>
                    </div>
                    <div className={styles.row}>
                        <span className={styles.fieldLabel}>スクロール</span>
                        <select
                            className={styles.select}
                            value={pageSettings.scrollDirection}
                            onChange={(e) => onUpdatePageSettings(page.id, { scrollDirection: e.target.value as ScrollDirection })}
                        >
                            {(Object.keys(SCROLL_DIRECTION_LABEL) as ScrollDirection[]).map((d) => (
                                <option key={d} value={d}>{SCROLL_DIRECTION_LABEL[d]}</option>
                            ))}
                        </select>
                    </div>
                    <p className={styles.hint}>
                        ページ {Math.round(page.width)}×{Math.round(page.height)} / 表示枠 {Math.round(viewportWidth)}×{Math.round(viewportHeight)}
                        <br />
                        {overflowsX || overflowsY
                            ? "表示枠からはみ出した部分がスクロールで表示されます。"
                            : "ページが表示枠に収まっているため、スクロールは発生しません。表示枠を小さくするとスクロールを確認できます。"}
                    </p>
                </section>
            )}

            <section className={styles.section}>
                <button className={styles.previewButton} onClick={() => onPreview(page.id)}>
                    ▶ このページからプレビュー
                </button>
            </section>
        </aside>
    )
}
