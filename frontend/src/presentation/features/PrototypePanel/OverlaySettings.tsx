import { useState } from "react"

import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { Overlay, OverlayAppearance, OverlayDismissType, OverlayTriggerType } from "@/domain/overlay"
import {
    APPEARANCE_LABEL,
    CONTEXT_PRESERVED_LABEL,
    DISMISS_LABEL,
    dismissTimeoutMs,
    hasDismiss,
    toggleDismiss,
    TRIGGER_LABEL,
    validateOverlay,
    withTimeoutMs,
} from "@/domain/overlay"

import { pageLayerOptions } from "./options"
import * as styles from "./PrototypePanel.css"

type Props = {
    overlay: Overlay
    /** 遷移元のレイヤー */
    node: LayerNode
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    pageLabels: Map<string, string>
    onChange: (overlay: Overlay) => void
}

const TRIGGER_PLACEHOLDER: Record<OverlayTriggerType, string> = {
    user_action: "例: ハンバーガーボタンを押す",
    system_event: "例: 通信エラーが起きる",
}

/**
 * オーバレイの設定（プロトタイプパネルの中）。
 * 重ねる UI と、4 つの属性（トリガー・出現・コンテキストの保持・消失）を決める。
 */
export function OverlaySettings({ overlay, node, elements, layerNodes, pageLabels, onChange }: Props) {
    const update = (patch: Partial<Overlay>) => onChange({ ...overlay, ...patch })
    const uiChoices = elements.filter((e) => e.id !== node.svgId)
    const timeoutMs = dismissTimeoutMs(overlay)
    const noDismiss = validateOverlay(overlay).includes("no_dismiss")

    return (
        <div className={styles.overlaySettings} data-overlay-settings>
            <div className={styles.row}>
                <span className={styles.fieldLabel}>重ねる UI</span>
                <select
                    className={styles.select}
                    value={overlay.overlayArtifactId}
                    aria-label="重ねる UI"
                    onChange={(e) => {
                        const ui = elements.find((el) => el.id === e.target.value)
                        if (ui) update({ overlayArtifactId: ui.id, name: ui.name, closeLayerNodeId: null })
                    }}
                >
                    {uiChoices.map((el) => (
                        <option key={el.id} value={el.id}>{pageLabels.get(el.id)}</option>
                    ))}
                </select>
            </div>

            {/* 1. トリガー（契機） */}
            <div className={styles.row}>
                <span className={styles.fieldLabel}>トリガー</span>
                <select
                    className={styles.select}
                    value={overlay.trigger.type}
                    aria-label="トリガー"
                    onChange={(e) => update({ trigger: { ...overlay.trigger, type: e.target.value as OverlayTriggerType } })}
                >
                    {(Object.keys(TRIGGER_LABEL) as OverlayTriggerType[]).map((t) => (
                        <option key={t} value={t}>{TRIGGER_LABEL[t]}</option>
                    ))}
                </select>
            </div>
            <div className={styles.row}>
                <span className={styles.fieldLabel} aria-hidden />
                <DetailInput
                    key={`${overlay.id}-${overlay.trigger.detail}`}
                    value={overlay.trigger.detail}
                    placeholder={TRIGGER_PLACEHOLDER[overlay.trigger.type]}
                    onCommit={(detail) => update({ trigger: { ...overlay.trigger, detail } })}
                />
            </div>
            {overlay.trigger.type === "system_event" && (
                <p className={styles.hint}>プレビューでは上部のバーの「システムイベント」から発生させます。</p>
            )}

            {/* 2. 出現（アニメーション） */}
            <div className={styles.row}>
                <span className={styles.fieldLabel}>出現</span>
                <select
                    className={styles.select}
                    value={overlay.appearance}
                    aria-label="出現"
                    onChange={(e) => update({ appearance: e.target.value as OverlayAppearance })}
                >
                    {(Object.keys(APPEARANCE_LABEL) as OverlayAppearance[]).map((a) => (
                        <option key={a} value={a}>{APPEARANCE_LABEL[a]}</option>
                    ))}
                </select>
            </div>

            {/* 3. コンテキストの保持（オーバレイの定義なので固定） */}
            <div className={styles.row}>
                <span className={styles.fieldLabel}>コンテキスト</span>
                <span className={styles.fixedValue} title="元の画面は消えず、その上に重なります（オーバレイの定義なので変えられません）">
                    {CONTEXT_PRESERVED_LABEL}
                </span>
            </div>

            {/* 4. 消失（クローズ）。複数を同時に選べる */}
            <div className={styles.dismissGroup} role="group" aria-label="消失">
                <span className={styles.fieldLabel}>消失</span>
                <div className={styles.dismissList}>
                    {(Object.keys(DISMISS_LABEL) as OverlayDismissType[]).map((type) => (
                        <div key={type}>
                            <label className={styles.checkboxRow}>
                                <input
                                    type="checkbox"
                                    checked={hasDismiss(overlay, type)}
                                    onChange={(e) => update({ dismiss: toggleDismiss(overlay.dismiss, type, e.target.checked) })}
                                />
                                {DISMISS_LABEL[type]}
                            </label>
                            {type === "timeout" && timeoutMs !== null && (
                                <SecondsInput
                                    key={`${overlay.id}-${timeoutMs}`}
                                    ms={timeoutMs}
                                    onCommit={(ms) => update({ dismiss: withTimeoutMs(overlay.dismiss, ms) })}
                                />
                            )}
                            {type === "close_button" && hasDismiss(overlay, "close_button") && (
                                <select
                                    className={`${styles.select} ${styles.dismissDetail}`}
                                    value={overlay.closeLayerNodeId ?? ""}
                                    aria-label="閉じるボタンのレイヤー"
                                    onChange={(e) => update({ closeLayerNodeId: e.target.value || null })}
                                >
                                    <option value="">右上に × を自動で付ける</option>
                                    {pageLayerOptions(layerNodes, overlay.overlayArtifactId).map((o) => (
                                        <option key={o.id} value={o.id}>{o.label}</option>
                                    ))}
                                </select>
                            )}
                        </div>
                    ))}
                </div>
            </div>
            {noDismiss && <p className={styles.hint}>閉じる方法がないため、プレビューでは別のページへ移るまで閉じません。</p>}
        </div>
    )
}

/** トリガーの補足。入力中は保存せず、フォーカスを外したとき・Enter で確定する */
function DetailInput({ value, placeholder, onCommit }: { value: string; placeholder: string; onCommit: (v: string) => void }) {
    const [draft, setDraft] = useState(value)
    return (
        <input
            className={styles.textInput}
            value={draft}
            placeholder={placeholder}
            aria-label="トリガーの補足"
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { if (draft.trim() !== value) onCommit(draft.trim()) }}
            onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }}
        />
    )
}

/** 時間経過の秒数（0.1 秒刻み）。正しくない値は元に戻す */
function SecondsInput({ ms, onCommit }: { ms: number; onCommit: (ms: number) => void }) {
    const [draft, setDraft] = useState(String(ms / 1000))
    function commit() {
        const seconds = Number(draft)
        if (!Number.isFinite(seconds) || seconds <= 0) {
            setDraft(String(ms / 1000))
            return
        }
        const next = Math.round(seconds * 10) * 100
        if (next !== ms) onCommit(Math.max(100, next))
    }
    return (
        <label className={`${styles.secondsRow} ${styles.dismissDetail}`}>
            <input
                className={`${styles.numberInput} ${styles.secondsInput}`}
                inputMode="decimal"
                value={draft}
                aria-label="閉じるまでの秒数"
                onChange={(e) => setDraft(e.target.value)}
                onBlur={commit}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur() }}
            />
            秒後に閉じる
        </label>
    )
}
