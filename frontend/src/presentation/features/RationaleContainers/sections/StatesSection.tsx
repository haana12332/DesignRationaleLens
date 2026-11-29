import { useState } from "react"

import type { RationalePayload, RecordChoice } from "@/domain/designDecision"
import { mainComment } from "@/domain/designDecision"
import type { GuiElement } from "@/domain/guiElement"
import type { LayerNode } from "@/domain/layerTree"
import type { ComponentState, ComponentStateGroup } from "@/domain/stateGroup"
import { canAddState, DEFAULT_BASE_STATE_NAME, orderedStates, STATEFUL_LAYERS } from "@/domain/stateGroup"
import { useLayerPick } from "@/presentation/hooks/layerPick"
import type { LocalBboxMap } from "@/presentation/hooks/useLayerBBoxes"
import { useRationaleMutations, useStateRationales } from "@/presentation/hooks/useRationales"
import { useStateGroupMutations } from "@/presentation/hooks/useStateGroups"

import { RationaleList } from "./RationaleList"
import { StateCanvas } from "./StateCanvas"
import * as styles from "./StateGroup.css"

type Props = {
    projectId: string | null
    /** 選択中のノード */
    node: LayerNode
    /** 選択中のノードが入っている状態グループ。なければ null */
    group: ComponentStateGroup | null
    groups: readonly ComponentStateGroup[]
    elements: readonly GuiElement[]
    layerNodes: readonly LayerNode[]
    layerBBoxes: LocalBboxMap
    /** 状態の追加・名前の変更などをできるか（研究者用。被験者の回答中は false） */
    canManage: boolean
}

/** 選ばれたノードと、入力中の状態名 */
type Adding = { candidate: LayerNode; baseName: string; newName: string }

function errorText(err: unknown): string {
    const body = (err as { body?: { error?: unknown } }).body
    return typeof body?.error === "string" ? body.error : (err as Error).message
}

/**
 * 左コンテナの「状態」欄。状態ごとに、小さなキャンバス（その状態のコンポーネント）と、状態そのものの設計根拠を並べる。
 * 「＋ 状態を追加」を押してから、レイヤーツリーで別の状態のコンポーネントを選ぶ（キャンバスのクリックでも選べる）。
 */
export function StatesSection(props: Props) {
    const { projectId, node, group, groups, layerNodes, canManage } = props
    const { create, add, edit, remove } = useStateGroupMutations(projectId)
    const [adding, setAdding] = useState<Adding | null>(null)
    const [error, setError] = useState<string | null>(null)
    const busy = create.isPending || add.isPending || edit.isPending || remove.isPending
    const byId = new Map(layerNodes.map((n) => [n.id, n]))

    const layerPick = useLayerPick()
    const pickOwner = `state-group:${node.id}`
    const picking = layerPick?.request?.owner === pickOwner

    /** レイヤーツリー（キャンバスでも可）で、別の状態のコンポーネントを選んでもらう */
    function startPick() {
        if (!layerPick) return
        setError(null)
        layerPick.start({
            owner: pickOwner,
            prompt: `「${node.figmaId}」の別の状態を選んでください（別のページにある同じコンポーネント）`,
            onPick: (layerNodeId) => {
                const candidate = byId.get(layerNodeId)
                if (!candidate) return "レイヤーが見つかりません"
                // 受け付けないときは理由をツリーの上に出し、選び直してもらう
                const problem = canAddState(groups, node, candidate, layerNodes)
                if (problem) return problem
                setAdding({ candidate, baseName: DEFAULT_BASE_STATE_NAME, newName: "" })
                return null
            },
        })
    }

    const stateful = (STATEFUL_LAYERS as readonly string[]).includes(node.layer)
    if (!group && !(canManage && stateful)) return null
    const states = group ? orderedStates(group) : []

    async function run(action: () => Promise<unknown>) {
        setError(null)
        try {
            await action()
            return true
        } catch (err) {
            setError(errorText(err))
            return false
        }
    }

    async function saveAdding() {
        if (!adding || !projectId) return
        const newName = adding.newName.trim()
        const baseName = adding.baseName.trim()
        if (newName === "" || (!group && baseName === "")) return
        const ok = await run(() =>
            group
                ? add.mutateAsync({ groupId: group.id, state: { layerNodeId: adding.candidate.id, stateName: newName } })
                : create.mutateAsync({
                      name: node.figmaId,
                      states: [
                          { layerNodeId: node.id, stateName: baseName },
                          { layerNodeId: adding.candidate.id, stateName: newName },
                      ],
                  }),
        )
        if (ok) setAdding(null)
    }

    function confirmRemove(s: ComponentState) {
        const message =
            states.length <= 2
                ? "状態が 1 つだけになるので、状態グループごと解除します。状態に付けた設計根拠も消えます（コンポーネントの設計根拠は残ります）。よろしいですか？"
                : `「${s.stateName}」をこの状態グループから外します。この状態に付けた設計根拠も消えます（コンポーネントの設計根拠は残ります）。よろしいですか？`
        if (window.confirm(message)) void run(() => remove.mutateAsync(s.id))
    }

    return (
        <section className={styles.states} aria-label="状態">
            <h3 className={styles.statesTitle}>状態{group ? `（${states.length}）` : ""}</h3>

            {states.map((s) => (
                <StateCard
                    key={s.id}
                    {...props}
                    state={s}
                    current={s.layerNodeId === node.id}
                    busy={busy}
                    onRename={(name) => run(() => edit.mutateAsync({ stateId: s.id, patch: { stateName: name } }))}
                    onMakeBase={() => void run(() => edit.mutateAsync({ stateId: s.id, patch: { isBase: true } }))}
                    onRemove={() => confirmRemove(s)}
                />
            ))}

            {canManage && (
                adding ? (
                    <div className={styles.panel} aria-label="状態を追加">
                        <span className={styles.panelSummary}>「{adding.candidate.figmaId}」を別の状態として追加します</span>
                        {!group && (
                            <label className={styles.stateRow}>
                                <span className={styles.label}>選択中のコンポーネントの状態名</span>
                                <input
                                    className={styles.input}
                                    value={adding.baseName}
                                    onChange={(e) => setAdding({ ...adding, baseName: e.target.value })}
                                />
                            </label>
                        )}
                        <label className={styles.stateRow}>
                            <span className={styles.label}>追加するコンポーネントの状態名</span>
                            <input
                                className={styles.input}
                                value={adding.newName}
                                onChange={(e) => setAdding({ ...adding, newName: e.target.value })}
                                placeholder="例: メニュー開"
                                autoFocus
                            />
                        </label>
                        <div className={styles.panelRow}>
                            <button
                                type="button"
                                className={styles.linkButton}
                                disabled={busy || adding.newName.trim() === "" || (!group && adding.baseName.trim() === "")}
                                onClick={() => void saveAdding()}
                            >
                                保存
                            </button>
                            <button type="button" className={styles.linkButton} onClick={() => setAdding(null)}>
                                キャンセル
                            </button>
                        </div>
                    </div>
                ) : picking ? (
                    <div className={styles.picking} role="status">
                        <span className={styles.pickTitle}>レイヤーツリーで、別の状態のコンポーネントを選んでください</span>
                        <span className={styles.pickHint}>別のページにある同じコンポーネントを選びます。キャンバスでクリックしても選べます。</span>
                        <button type="button" className={styles.linkButton} onClick={() => layerPick?.cancel()}>
                            やめる（Esc）
                        </button>
                    </div>
                ) : (
                    <button type="button" className={styles.addState} onClick={startPick} disabled={!layerPick || busy} data-log-id="state-add">
                        ＋ 状態を追加（レイヤーツリーから選ぶ）
                    </button>
                )
            )}

            {error && <p className={styles.error} role="alert">{error}</p>}
        </section>
    )
}

type CardProps = Props & {
    state: ComponentState
    current: boolean
    busy: boolean
    onRename: (name: string) => Promise<boolean>
    onMakeBase: () => void
    onRemove: () => void
}

/** 状態 1 つ分：名前・小さなキャンバス・状態の設計根拠 */
function StateCard({ state, current, elements, layerNodes, layerBBoxes, canManage, busy, onRename, onMakeBase, onRemove }: CardProps) {
    const stateNode = layerNodes.find((n) => n.id === state.layerNodeId)
    const element = elements.find((e) => e.id === stateNode?.svgId)
    const query = useStateRationales(state.id)
    const { create, update, remove } = useRationaleMutations()
    const [managing, setManaging] = useState(false)
    const [name, setName] = useState(state.stateName)
    const label = `状態「${state.stateName}」${element ? `（${element.name}）` : ""}`

    return (
        <article className={`${styles.card} ${current ? styles.cardCurrent : ""}`} data-state-card={state.stateName}>
            <div className={styles.cardHeader}>
                <h4 className={styles.stateName}>{state.stateName}</h4>
                {state.isBase && <span className={styles.badge}>基本状態</span>}
                {current && <span className={`${styles.badge} ${styles.badgeCurrent}`}>選択中</span>}
                {element && <span className={styles.pageName}>{element.name}</span>}
                {canManage && (
                    <button
                        type="button"
                        className={`${styles.linkButton} ${styles.cardMenu}`}
                        onClick={() => setManaging((m) => !m)}
                        aria-expanded={managing}
                    >
                        {managing ? "閉じる" : "編集"}
                    </button>
                )}
            </div>

            {managing && (
                <div className={styles.stateRow}>
                    <input className={styles.input} value={name} onChange={(e) => setName(e.target.value)} aria-label="状態名" />
                    {name.trim() !== "" && name.trim() !== state.stateName && (
                        <button type="button" className={styles.linkButton} disabled={busy} onClick={() => void onRename(name.trim())}>
                            名前を保存
                        </button>
                    )}
                    {!state.isBase && (
                        <button type="button" className={styles.linkButton} disabled={busy} onClick={onMakeBase}>
                            基本状態にする
                        </button>
                    )}
                    <button type="button" className={styles.linkButton} disabled={busy} onClick={onRemove}>
                        外す
                    </button>
                </div>
            )}

            {element ? (
                <StateCanvas element={element} focus={layerBBoxes.get(state.layerNodeId) ?? null} label={label} />
            ) : (
                <p className={styles.note}>この状態のコンポーネントが見つかりません（ページが削除されたかもしれません）</p>
            )}

            <RationaleList
                title="状態の設計根拠"
                view="state"
                place={stateNode?.layer ?? "organism"}
                items={query.data?.state ?? []}
                onCreate={async (choice: RecordChoice, payload: RationalePayload) => {
                    await create.mutateAsync({
                        target: { kind: "state", stateId: state.id },
                        determineType: choice.code,
                        content: mainComment(choice.spec, payload),
                        payload,
                    })
                }}
                onUpdate={async (rationale, choice, payload) => {
                    await update.mutateAsync({ id: rationale.id, content: mainComment(choice.spec, payload), payload })
                }}
                onDelete={async (rationale) => {
                    await remove.mutateAsync(rationale.id)
                }}
                emptyText="＋ から、この状態の状態設計（作成理由・起きる条件）を記録できます"
                loading={query.isLoading}
                error={query.error}
            />
        </article>
    )
}
