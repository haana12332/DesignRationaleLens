import { useEffect, useId, useRef } from "react"

import type { Measurement, MeasurementAxis } from "@/domain/designDecision"
import { MEASUREMENT_AXIS_LABEL } from "@/domain/designDecision"
import { useLayerPick } from "@/presentation/hooks/layerPick"

import * as editor from "../sections/RationaleEditor.css"
import * as styles from "./Measurement.css"
import { useMeasurementContext } from "./MeasurementContext"

type Props = {
    value: readonly Measurement[]
    onChange: (next: Measurement[]) => void
}

type End = "from" | "to"

/**
 * 設計根拠を編集するときに、メジャーを置く・直す・外す（研究者用）。
 * 起点・終点は、ボタンを押してからレイヤーツリー（またはキャンバス）でレイヤーをクリックして決める。
 * 「＋ メジャーを置く」は、起点をこの設計根拠の対象にして、すぐに終点の指定に入る。
 * 編集中のメジャーはキャンバスにそのまま出るので、置いた位置を見ながら直せる。
 */
export function MeasurementEditor({ value, onChange }: Props) {
    const context = useMeasurementContext()
    const pick = useLayerPick()
    const editorId = useId()
    // 指定を待っている間に値が変わっても、最新の値に書き込む（描画のあとで合わせる）
    const valueRef = useRef(value)
    const onChangeRef = useRef(onChange)
    const pickRef = useRef(pick)
    useEffect(() => {
        valueRef.current = value
        onChangeRef.current = onChange
        pickRef.current = pick
    })

    // 編集を閉じたら、この編集欄の指定依頼もやめる
    useEffect(
        () => () => {
            const current = pickRef.current
            if (current?.request?.owner.startsWith(editorId)) current.cancel()
        },
        [editorId],
    )

    if (!context) return null
    const { layerOptions, defaultFromId } = context
    const labelOf = (id: string | null) => (id ? layerOptions.find((o) => o.id === id)?.label.trim() ?? "（見つからないレイヤー）" : null)

    const update = (id: string, patch: Partial<Measurement>) =>
        onChangeRef.current(valueRef.current.map((m) => (m.id === id ? { ...m, ...patch } : m)))

    const ownerOf = (id: string, end: End) => `${editorId}:${id}:${end}`
    const pickingEnd = (id: string): End | null => {
        const owner = pick?.request?.owner
        if (owner === ownerOf(id, "from")) return "from"
        if (owner === ownerOf(id, "to")) return "to"
        return null
    }

    /** ツリーでレイヤーを指定してもらう。同じページのレイヤーだけ受け付ける */
    function startPick(index: number, m: Measurement, end: End) {
        if (!pick) return
        pick.start({
            owner: ownerOf(m.id, end),
            prompt:
                end === "from"
                    ? `メジャー ${index + 1} の起点にするレイヤーをクリックしてください`
                    : `メジャー ${index + 1} の終点にするレイヤーをクリックしてください（起点と同じレイヤーなら、その大きさを測ります）`,
            onPick: (layerNodeId) => {
                if (!layerOptions.some((o) => o.id === layerNodeId)) return "この設計根拠と同じページのレイヤーを選んでください"
                const current = valueRef.current.find((x) => x.id === m.id)
                if (!current) return null
                if (end === "from") {
                    // 起点を終点と同じにしたら、大きさを測る
                    update(m.id, { fromLayerNodeId: layerNodeId, toLayerNodeId: current.toLayerNodeId === layerNodeId ? null : current.toLayerNodeId })
                } else {
                    update(m.id, { toLayerNodeId: layerNodeId === current.fromLayerNodeId ? null : layerNodeId })
                }
                return null
            },
        })
    }

    function add() {
        const from = defaultFromId ?? layerOptions[0]?.id
        if (!from) return
        const m: Measurement = { id: crypto.randomUUID(), fromLayerNodeId: from, toLayerNodeId: null, axis: "horizontal" }
        onChangeRef.current([...valueRef.current, m])
        valueRef.current = [...valueRef.current, m]
        // 起点はこの設計根拠の対象。続けてツリーで終点を選んでもらう
        startPick(valueRef.current.length - 1, m, "to")
    }

    return (
        <div className={editor.field} data-measurement-editor>
            <p className={editor.fieldLabel}>
                メジャー<span className={styles.hint}>（レビュー者がこの設計根拠にホバーすると、キャンバスにオレンジで表示されます）</span>
            </p>
            {value.map((m, i) => {
                const picking = pickingEnd(m.id)
                return (
                    <div key={m.id} className={styles.row} data-measurement-row={m.id}>
                        <span className={styles.index}>{i + 1}</span>
                        {pick ? (
                            <>
                                <button
                                    type="button"
                                    className={`${styles.pointButton} ${picking === "from" ? styles.pointButtonPicking : ""}`}
                                    title="押してから、レイヤーツリーで起点のレイヤーをクリック"
                                    onClick={() => (picking === "from" ? pick.cancel() : startPick(i, m, "from"))}
                                    data-measurement-end="from"
                                >
                                    {picking === "from" ? "ツリーで選択中…" : labelOf(m.fromLayerNodeId)}
                                </button>
                                <span className={styles.arrow}>→</span>
                                <button
                                    type="button"
                                    className={`${styles.pointButton} ${picking === "to" ? styles.pointButtonPicking : ""}`}
                                    title="押してから、レイヤーツリーで終点のレイヤーをクリック"
                                    onClick={() => (picking === "to" ? pick.cancel() : startPick(i, m, "to"))}
                                    data-measurement-end="to"
                                >
                                    {picking === "to" ? "ツリーで選択中…" : labelOf(m.toLayerNodeId) ?? "（起点の大きさ）"}
                                </button>
                            </>
                        ) : (
                            // ツリーで指定できない場所（テストなど）では、一覧から選ぶ
                            <>
                                <select
                                    className={styles.select}
                                    aria-label="起点のレイヤー"
                                    value={m.fromLayerNodeId}
                                    onChange={(e) => update(m.id, { fromLayerNodeId: e.target.value })}
                                >
                                    {layerOptions.map((o) => (
                                        <option key={o.id} value={o.id}>{o.label}</option>
                                    ))}
                                </select>
                                <span className={styles.arrow}>→</span>
                                <select
                                    className={styles.select}
                                    aria-label="終点のレイヤー"
                                    value={m.toLayerNodeId ?? ""}
                                    onChange={(e) => update(m.id, { toLayerNodeId: e.target.value || null })}
                                >
                                    <option value="">（起点の大きさを測る）</option>
                                    {layerOptions
                                        .filter((o) => o.id !== m.fromLayerNodeId)
                                        .map((o) => (
                                            <option key={o.id} value={o.id}>{o.label}</option>
                                        ))}
                                </select>
                            </>
                        )}
                        <select
                            className={styles.axisSelect}
                            aria-label="測る向き"
                            value={m.axis}
                            onChange={(e) => update(m.id, { axis: e.target.value as MeasurementAxis })}
                        >
                            {(Object.keys(MEASUREMENT_AXIS_LABEL) as MeasurementAxis[]).map((a) => (
                                <option key={a} value={a}>{MEASUREMENT_AXIS_LABEL[a]}</option>
                            ))}
                        </select>
                        <button
                            type="button"
                            className={editor.iconButton}
                            aria-label={`メジャー ${i + 1} を外す`}
                            title="このメジャーを外す"
                            onClick={() => {
                                if (picking) pick?.cancel()
                                onChangeRef.current(valueRef.current.filter((x) => x.id !== m.id))
                            }}
                        >
                            ✕
                        </button>
                        {/* 終点を選んでいる最中は、終点なし（起点の大きさ）にもできる */}
                        {picking === "to" && (
                            <button
                                type="button"
                                className={styles.sizeButton}
                                onClick={() => {
                                    update(m.id, { toLayerNodeId: null })
                                    pick?.cancel()
                                }}
                            >
                                終点なし（起点の大きさを測る）
                            </button>
                        )}
                    </div>
                )
            })}
            <button type="button" className={styles.addButton} onClick={add} disabled={layerOptions.length === 0}>
                ＋ メジャーを置く
            </button>
            {pick && value.length > 0 && (
                <p className={styles.usage}>起点・終点のボタンを押してから、左のレイヤーツリーでレイヤーをクリックすると変えられます。</p>
            )}
        </div>
    )
}
