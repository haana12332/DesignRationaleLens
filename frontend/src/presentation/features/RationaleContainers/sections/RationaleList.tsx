import { useState } from "react"
import type { ReactNode } from "react"

import type { Rationale, RationalePayload, RecordChoice, RecordPlace, RecordView } from "@/domain/designDecision"
import { emptyPayload, findRecordChoice, recordableChoices } from "@/domain/designDecision"

import { propertyTypesOf, withPropertyHeading } from "./propertyOptions"
import { RationaleItem } from "./RationaleItem"
import * as styles from "./RationaleEditor.css"

/** 属性の判断型で選べるプロパティ 1 つ分（位置・サイズ・テキストは複数の属性のまとまり） */
export type PropertyOption = { key: string; label: string; summary: string; attributeTypes: string[] }

type Draft = { key: string; choice: RecordChoice; property: PropertyOption | null }

type Props = {
    title: string
    /** 判断型を選ぶ場所（choices を渡すときは不要） */
    view?: RecordView
    place?: RecordPlace
    /** 選べるものを直接渡す（オーバレイ設計など、判断型の表にないもの） */
    choices?: readonly RecordChoice[]
    /** 保存済みの設計根拠 */
    items: readonly Rationale[]
    /** 一覧から外す判断型（別の場所に表示するもの。＋ のメニューには残す） */
    hide?: (choice: RecordChoice) => boolean
    /** ＋ で選んだときに呼ぶ。true を返したら一覧には下書きを足さない（別の場所で編集する） */
    onPick?: (choice: RecordChoice) => boolean
    onCreate: (choice: RecordChoice, payload: RationalePayload, property: PropertyOption | null) => Promise<void>
    onUpdate: (rationale: Rationale, choice: RecordChoice, payload: RationalePayload) => Promise<void>
    onDelete: (rationale: Rationale) => Promise<void>
    /** 属性（右）のとき：判断型ごとに選べるプロパティ（コンポーネントで使われている属性だけ） */
    propertyOptions?: (code: string) => PropertyOption[]
    /** 属性（右）のとき：保存済みの設計根拠の「プロパティ」の表示 */
    renderProperty?: (rationale: Rationale) => ReactNode
    emptyText: string
    loading?: boolean
    error?: Error | null
}

let draftSeq = 0

/**
 * 設計根拠の一覧と追加。
 * ＋ → この場所（層・リンク）で選べる判断型を選ぶ → 下書きが編集状態で開く → 保存。
 * 保存済みのものは、中身のクリックか鉛筆ボタンで修正に入る。
 */
export function RationaleList(props: Props) {
    const { title, view, place, items, hide, onPick, onCreate, onUpdate, onDelete, propertyOptions, renderProperty } = props
    const fixedChoices = props.choices
    const [menuOpen, setMenuOpen] = useState(false)
    const [drafts, setDrafts] = useState<Draft[]>([])
    const [editingId, setEditingId] = useState<string | null>(null)
    const [deleteError, setDeleteError] = useState<string | null>(null)

    // 属性の判断型は、選べるプロパティがあるものだけ出す
    const choices = fixedChoices
        ? [...fixedChoices]
        : view && place
          ? recordableChoices(view, place).filter((c) => view !== "attribute" || (propertyOptions?.(c.code).length ?? 0) > 0)
          : []
    const choiceOf = (r: Rationale) =>
        fixedChoices
            ? fixedChoices.find((c) => c.code === r.determineType && c.target === r.target) ?? null
            : findRecordChoice(r.determineType, r.target)
    const saved = items
        .map((r) => ({ rationale: r, choice: choiceOf(r) }))
        .filter((x): x is { rationale: Rationale; choice: RecordChoice } => x.choice !== null && !hide?.(x.choice))

    function pick(choice: RecordChoice) {
        setMenuOpen(false)
        if (onPick?.(choice)) return
        setDrafts((d) => [...d, { key: `draft-${++draftSeq}`, choice, property: null }])
    }

    async function remove(rationale: Rationale) {
        if (!window.confirm("この設計根拠を削除しますか？")) return
        setDeleteError(null)
        try {
            await onDelete(rationale)
        } catch (err) {
            setDeleteError((err as Error).message)
        }
    }

    const isAttribute = view === "attribute"

    return (
        <section className={styles.list} aria-label={title}>
            <div className={styles.listHeader}>
                <h3 className={styles.listTitle}>{title}</h3>
                {choices.length > 0 && (
                    <div>
                        <button
                            type="button"
                            className={styles.addButton}
                            onClick={() => setMenuOpen((o) => !o)}
                            aria-label="設計根拠を追加"
                            aria-expanded={menuOpen}
                            title="設計根拠を追加"
                        >
                            ＋
                        </button>
                    </div>
                )}
            </div>

            {/* メニューは通常の流れに置く（コンテナの高さに含めて、枠の外で切れないようにする） */}
            {menuOpen && choices.length > 0 && (
                <div className={styles.menu} role="menu">
                    {choices.map((c) => (
                        <button
                            key={`${c.code}@${c.target}`}
                            type="button"
                            role="menuitem"
                            className={styles.menuItem}
                            onClick={() => pick(c)}
                            data-choice={`${c.code}@${c.target}`}
                        >
                            {c.label}
                            <span className={styles.menuHint}>{c.decision.reviewQuestions}</span>
                        </button>
                    ))}
                </div>
            )}

            {props.error && <p className={styles.errorText}>設計根拠を読み込めませんでした（{props.error.message}）。migrations/009 を実行したか確認してください。</p>}
            {deleteError && <p className={styles.errorText}>{deleteError}</p>}
            {!props.error && !props.loading && saved.length === 0 && drafts.length === 0 && (
                <p className={styles.emptyText}>{choices.length > 0 ? props.emptyText : "この層では記録する設計根拠はありません"}</p>
            )}

            {saved.map(({ rationale, choice }) => (
                <RationaleItem
                    key={rationale.id}
                    // 静的・動的プロパティは「サイズの調整」のように、プロパティ名を見出しにする
                    choice={isAttribute ? withPropertyHeading(choice, propertyTypesOf(rationale)) : choice}
                    payload={{ ...emptyPayload(choice.spec), ...rationale.payload }}
                    property={isAttribute ? renderProperty?.(rationale) : undefined}
                    editing={editingId === rationale.id}
                    onStartEdit={() => setEditingId(rationale.id)}
                    onCancel={() => setEditingId(null)}
                    onSave={async (payload) => {
                        await onUpdate(rationale, choice, payload)
                        setEditingId(null)
                    }}
                    onDelete={() => void remove(rationale)}
                />
            ))}

            {drafts.map((draft) => {
                const options = isAttribute ? propertyOptions?.(draft.choice.code) ?? [] : []
                const closeDraft = () => setDrafts((d) => d.filter((x) => x.key !== draft.key))
                return (
                    <RationaleItem
                        key={draft.key}
                        choice={isAttribute ? withPropertyHeading(draft.choice, draft.property?.attributeTypes ?? []) : draft.choice}
                        payload={emptyPayload(draft.choice.spec)}
                        editing
                        onStartEdit={() => {}}
                        onCancel={closeDraft}
                        canSave={!isAttribute || draft.property !== null}
                        extraEditor={
                            isAttribute ? (
                                <div className={styles.field}>
                                    <p className={styles.fieldLabel}>プロパティ（どの属性についての根拠か）</p>
                                    <select
                                        className={styles.select}
                                        value={draft.property?.key ?? ""}
                                        autoFocus
                                        onChange={(e) =>
                                            setDrafts((d) =>
                                                d.map((x) =>
                                                    x.key === draft.key ? { ...x, property: options.find((o) => o.key === e.target.value) ?? null } : x,
                                                ),
                                            )
                                        }
                                    >
                                        <option value="">選んでください</option>
                                        {options.map((o) => (
                                            <option key={o.key} value={o.key}>
                                                {o.label}（{o.summary}）
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : undefined
                        }
                        onSave={async (payload) => {
                            await onCreate(draft.choice, payload, draft.property)
                            closeDraft()
                        }}
                    />
                )
            })}
        </section>
    )
}
