import { useEffect, useRef, useState } from "react"

import type { Rationale, RationaleImage, RationalePayload, RecordChoice, TimelineTarget } from "@/domain/designDecision"
import {
    choiceKey, commentOf, DESIGN_DECISION_TYPES, linkableChoices, payloadForChoice, specForCode,
} from "@/domain/designDecision"
import type { LayerNode } from "@/domain/layerTree"
import { LAYER_LABEL_MAP, layerDisplayName } from "@/domain/layerTree"
import type { TimelineStepInput } from "@/infra/rationaleApi"
import type { PropertyOption } from "@/presentation/features/RationaleContainers/sections/RationaleList"
import { imageToDataUrl } from "@/presentation/utils/imageToDataUrl"

import * as styles from "./TimelineStepForm.css"

/** 対象の階層（HTML インポートと同じ値） */
const TARGET_LAYERS = [
    { value: "page", label: "ページ（P_）" },
    { value: "template", label: "テンプレート（T_）" },
    { value: "organism", label: "有機体（O_）" },
    { value: "molecule", label: "分子（M_）" },
    { value: "atom", label: "原子（A_）" },
    { value: "attribute", label: "属性" },
] as const

/** 要素を選んでいないときの選択肢の値（判断型だけ決めて未紐づけで保存する） */
const UNLINKED = "unlinked"

/** キャンバスの要素を選んで紐づけるために、時系列型の外から受け取るもの */
export type TimelineLinking = {
    layerNodes: readonly LayerNode[]
    /** いまキャンバス・レイヤーツリーで選ばれている要素 */
    selectedLayerNodeId: string | null
    /** キャンバスの選択を変える（紐づいた要素を見せる・選び直す） */
    onSelectLayerNode: (id: string | null) => void
    /** 属性の判断型で選べるプロパティ */
    propertyOptionsOf: (node: LayerNode, code: string) => PropertyOption[]
    /** 画面遷移が付いている要素（状態遷移などをリンクに付けられる） */
    transitionSourceIds: ReadonlySet<string>
}

type Props = {
    /** 編集するステップ。null なら新規追加 */
    initial: Rationale | null
    /** ステップの番号（見出し用） */
    stepNumber: number
    saving: boolean
    /** 保存する。成功したら resolve、失敗したら reject（メッセージを表示する） */
    onSave: (step: TimelineStepInput) => Promise<void>
    onClose: () => void
    linking: TimelineLinking
}

function snapshotsOf(r: Rationale | null): RationaleImage[] {
    const v = r?.payload["snapshots"]
    return Array.isArray(v) ? v.filter((x): x is RationaleImage => typeof x === "object" && x !== null && "dataUrl" in x) : []
}

function stringOf(r: Rationale | null, key: string): string {
    const v = r?.payload[key]
    return typeof v === "string" ? v : ""
}

/** 保存済みの properties（属性の判断型が指すプロパティのまとまり） */
function propertiesOf(r: Rationale | null): string[] {
    const v = r?.payload["properties"]
    const listed = Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []
    return listed.length > 0 ? listed : r?.attributeType ? [r.attributeType] : []
}

/** 選択肢の値 → 判断型と付け先 */
function parseChoiceValue(value: string): { target: string; code: string } | null {
    const i = value.indexOf(":")
    return i < 0 ? null : { target: value.slice(0, i), code: value.slice(i + 1) }
}

/**
 * 時系列ログの 1 ステップを入力するパネル（キャンバスを触れるよう、画面の右に固定した非モーダル）。
 * キャンバスで要素を選び、判断型を選ぶと、構造型でもその要素の設計根拠として表示される。
 * 新規では「保存して次へ」で続けて入力できる。
 */
export function TimelineStepForm({ initial, stepNumber, saving, onSave, onClose, linking }: Props) {
    const isNew = initial === null
    const { layerNodes, selectedLayerNodeId, onSelectLayerNode, propertyOptionsOf, transitionSourceIds } = linking

    const initialElementId = initial?.targetLayerNodeId ?? null
    // 新規は、いまキャンバスで選んでいる要素から始める。選んでいなければ、すぐにキャンバスで選べる状態で開く
    const [elementId, setElementId] = useState<string | null>(() =>
        isNew && selectedLayerNodeId && layerNodes.some((n) => n.id === selectedLayerNodeId) ? selectedLayerNodeId : initialElementId,
    )
    const [picking, setPicking] = useState(() => isNew && !selectedLayerNodeId)
    // キャンバスの選択が変わったかを見るための、直前の選択
    const [seenSelection, setSeenSelection] = useState(selectedLayerNodeId)
    const [choiceValue, setChoiceValue] = useState(() => {
        if (!initial) return ""
        return initialElementId ? `${initial.target}:${initial.determineType}` : `${UNLINKED}:${initial.determineType}`
    })
    const [propertyKey, setPropertyKey] = useState<string | null>(null)
    const [targetLayer, setTargetLayer] = useState(
        () => stringOf(initial, "targetLayer") || (layerNodes.find((n) => n.id === elementId)?.layer ?? ""),
    )
    const [operation, setOperation] = useState(initial?.operationContent ?? "")
    const [comment, setComment] = useState(() =>
        initial ? commentOf(specForCode(initial.determineType, initial.target), initial.payload, initial.content) : "",
    )
    const [images, setImages] = useState<RationaleImage[]>(() => snapshotsOf(initial))
    const [error, setError] = useState<string | null>(null)
    const [dragOver, setDragOver] = useState(false)
    const fileInputRef = useRef<HTMLInputElement>(null)
    const commentRef = useRef<HTMLTextAreaElement>(null)

    const element = elementId ? layerNodes.find((n) => n.id === elementId) ?? null : null

    // この要素で選べる判断型（要素がなければ、判断型だけ決めて未紐づけで保存する）
    const options: RecordChoice[] = element
        ? linkableChoices(element.layer, {
            hasTransition: transitionSourceIds.has(element.id),
            hasPropertyOptions: (code) => propertyOptionsOf(element, code).length > 0,
        })
        : []
    const parsed = parseChoiceValue(choiceValue)
    const choice = element && parsed ? options.find((c) => choiceKey(c) === choiceValue) ?? null : null
    const propertyOptions = element && choice?.target === "attribute" ? propertyOptionsOf(element, choice.code) : []
    // 保存済みのプロパティに合うものを最初に選んでおく
    const savedProperties = propertiesOf(initial)
    const property =
        propertyOptions.find((p) => p.key === propertyKey) ??
        (propertyKey === null ? propertyOptions.find((p) => p.attributeTypes.some((t) => savedProperties.includes(t))) : undefined) ??
        null

    // 編集を開いたとき、紐づいている要素をキャンバスで選んで見せる
    useEffect(() => {
        if (initialElementId) onSelectLayerNode(initialElementId)
        // 開いたときだけ
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])

    // Esc で閉じる
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !saving) onClose()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [onClose, saving])

    /** 対象の要素を変える。今の判断型がその要素で選べなければ、同じ判断型の別の付け先 → なし の順に合わせる */
    function chooseElement(id: string | null) {
        setElementId(id)
        setPropertyKey(null)
        const next = id ? layerNodes.find((n) => n.id === id) ?? null : null
        if (next) setTargetLayer(next.layer)
        const code = parsed?.code
        if (!code) return
        if (!next) {
            setChoiceValue(`${UNLINKED}:${code}`)
            return
        }
        const nextOptions = linkableChoices(next.layer, {
            hasTransition: transitionSourceIds.has(next.id),
            hasPropertyOptions: (c) => propertyOptionsOf(next, c).length > 0,
        })
        const same = nextOptions.find((c) => choiceKey(c) === choiceValue) ?? nextOptions.find((c) => c.code === code)
        setChoiceValue(same ? choiceKey(same) : "")
    }

    // 「キャンバスで選ぶ」中にキャンバス・レイヤーツリーで要素が選ばれたら、それを対象にする
    // （選択が変わったときだけ、描画中に状態を合わせる）
    if (selectedLayerNodeId !== seenSelection) {
        setSeenSelection(selectedLayerNodeId)
        if (picking && selectedLayerNodeId && selectedLayerNodeId !== elementId) {
            chooseElement(selectedLayerNodeId)
            setPicking(false)
        }
    }

    function startPicking() {
        // いまの選択を外しておき、次にクリックされた要素を受け取る
        onSelectLayerNode(null)
        setPicking(true)
        setError(null)
    }

    async function addFiles(files: File[]) {
        const imageFiles = files.filter((f) => f.type.startsWith("image/"))
        if (imageFiles.length === 0) return
        try {
            const added = await Promise.all(imageFiles.map(async (f) => ({ dataUrl: await imageToDataUrl(f) })))
            setImages((prev) => [...prev, ...added])
            setError(null)
        } catch (err) {
            setError((err as Error).message)
        }
    }

    function handlePaste(e: React.ClipboardEvent) {
        const files = Array.from(e.clipboardData.files)
        if (files.some((f) => f.type.startsWith("image/"))) {
            e.preventDefault()
            void addFiles(files)
        }
    }

    function resetForNext() {
        // 判断の種類と階層は続けて同じものを入れることが多いので残す。要素は次のステップで選び直す
        setOperation("")
        setComment("")
        setImages([])
        setError(null)
        setElementId(null)
        setPropertyKey(null)
        if (parsed) setChoiceValue(`${UNLINKED}:${parsed.code}`)
        startPicking()
    }

    async function submit(next: boolean) {
        if (!parsed || (element && !choice)) {
            setError(element ? "この要素で記録する判断の種類を選んでください" : "判断の種類を選んでください")
            return
        }
        if (choice?.target === "attribute" && !property) {
            setError("プロパティを選んでください")
            return
        }
        if (!comment.trim()) {
            setError("コメントを入力してください")
            return
        }

        let target: TimelineTarget | null = null
        if (element && choice) {
            if (choice.target === "attribute" && property) {
                target = { kind: "attribute", layerNodeId: element.id, attributeTypes: property.attributeTypes }
            } else if (choice.target === "link") {
                target = { kind: "link", sourceLayerNodeId: element.id }
            } else {
                target = { kind: "component", layerNodeId: element.id }
            }
        }

        // 既存の payload にある他の項目（メジャーなど）は残し、画像・階層・プロパティは入力どおりにする
        const existing: RationalePayload = { ...(initial?.payload ?? {}) }
        if (images.length > 0) existing.snapshots = images
        else delete existing.snapshots
        if (targetLayer) existing.targetLayer = targetLayer
        else delete existing.targetLayer
        if (target?.kind === "attribute") existing.properties = target.attributeTypes
        else delete existing.properties
        const spec = choice?.spec ?? specForCode(parsed.code)
        // タイトルは操作内容と必ず同じにする（別には編集させない。空なら判断の種類の名前で表示）
        const { payload, content } = payloadForChoice(spec, { comment, title: operation, existing })

        try {
            await onSave({
                determineType: parsed.code,
                content,
                payload,
                operationContent: operation.trim() || null,
                target,
            })
            if (next) resetForNext()
            else onClose()
        } catch (err) {
            setError(`保存に失敗しました: ${(err as Error).message}`)
        }
    }

    const heading = isNew ? `Step ${stepNumber} を追加` : `Step ${stepNumber} を編集`

    return (
        <aside
            className={styles.panel}
            onPaste={handlePaste}
            role="dialog"
            aria-label={heading}
            data-log-region="timeline-step-form"
        >
            <p className={styles.title}>{heading}</p>

            {/* 対象の要素（キャンバスで選ぶ） */}
            <div className={styles.field}>
                <span className={styles.label}>対象の要素（選ぶと構造型でもこの要素の設計根拠として表示されます）</span>
                <div className={`${styles.elementBox} ${picking ? styles.elementBoxPicking : ""}`} data-element-picker>
                    {picking ? (
                        <span className={styles.pickingText}>🎯 キャンバスかレイヤーツリーで要素をクリックしてください</span>
                    ) : element ? (
                        <span className={styles.elementName} data-selected-element={element.id}>
                            <span className={styles.elementLayer}>{LAYER_LABEL_MAP[element.layer]}</span>
                            {layerDisplayName(element.figmaId)}
                        </span>
                    ) : (
                        <span className={styles.elementEmpty}>未紐づけ（時系列型にだけ表示されます）</span>
                    )}
                    <span className={styles.elementActions}>
                        {picking ? (
                            <button type="button" className={styles.btnSecondary} onClick={() => setPicking(false)}>
                                やめる
                            </button>
                        ) : (
                            <button type="button" className={styles.btnSecondary} onClick={startPicking}>
                                🎯 キャンバスで選ぶ
                            </button>
                        )}
                        {element && !picking && (
                            <button type="button" className={styles.btnSecondary} onClick={() => chooseElement(null)}>
                                紐づけを外す
                            </button>
                        )}
                    </span>
                </div>
            </div>

            <div className={styles.row}>
                <label className={`${styles.field} ${styles.half}`}>
                    <span className={styles.label}>
                        判断の種類<span className={styles.required}>*</span>
                    </span>
                    <select
                        className={styles.input}
                        value={element ? (choice ? choiceValue : "") : parsed ? `${UNLINKED}:${parsed.code}` : ""}
                        onChange={(e) => {
                            setChoiceValue(e.target.value)
                            setPropertyKey(null)
                        }}
                        aria-label="判断の種類"
                    >
                        <option value="">選択してください</option>
                        {element
                            ? options.map((c) => (
                                <option key={choiceKey(c)} value={choiceKey(c)}>
                                    {c.decision.name}
                                    {/* 同じ判断型でもコンポーネント・属性・リンクで別に記録される */}
                                    {c.target === "attribute" ? "（属性）" : c.target === "link" ? "（リンク）" : ""}
                                </option>
                            ))
                            : DESIGN_DECISION_TYPES.map((t) => (
                                <option key={t.code} value={`${UNLINKED}:${t.code}`}>
                                    {t.name}
                                </option>
                            ))}
                    </select>
                </label>
                <label className={`${styles.field} ${styles.half}`}>
                    <span className={styles.label}>対象の階層</span>
                    <select className={styles.input} value={targetLayer} onChange={(e) => setTargetLayer(e.target.value)}>
                        <option value="">（指定なし）</option>
                        {TARGET_LAYERS.map((l) => (
                            <option key={l.value} value={l.value}>
                                {l.label}
                            </option>
                        ))}
                    </select>
                </label>
            </div>

            {/* 属性の判断型は、どのプロパティについての判断かを選ぶ（構造型の右コンテナと同じ） */}
            {choice?.target === "attribute" && (
                <label className={styles.field}>
                    <span className={styles.label}>
                        プロパティ<span className={styles.required}>*</span>
                    </span>
                    <select
                        className={styles.input}
                        value={property?.key ?? ""}
                        onChange={(e) => setPropertyKey(e.target.value)}
                        aria-label="プロパティ"
                    >
                        <option value="">選択してください</option>
                        {propertyOptions.map((p) => (
                            <option key={p.key} value={p.key}>
                                {p.label}
                                {p.summary ? `（${p.summary}）` : ""}
                            </option>
                        ))}
                    </select>
                </label>
            )}

            <div className={styles.field}>
                <span className={styles.label}>作業時の画像（複数可）</span>
                <div
                    className={`${styles.dropZone} ${dragOver ? styles.dropZoneActive : ""}`}
                    onDragOver={(e) => {
                        e.preventDefault()
                        setDragOver(true)
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                        e.preventDefault()
                        setDragOver(false)
                        void addFiles(Array.from(e.dataTransfer.files))
                    }}
                >
                    <span>
                        画像をドロップ、Ctrl+V で貼り付け、または{" "}
                        <button type="button" className={styles.btnSecondary} onClick={() => fileInputRef.current?.click()}>
                            ファイルを選択
                        </button>
                    </span>
                    {images.length > 0 && (
                        <div className={styles.thumbs}>
                            {images.map((img, i) => (
                                <div key={i} className={styles.thumb}>
                                    <img className={styles.thumbImage} src={img.dataUrl} alt={`画像 ${i + 1}`} />
                                    <button
                                        type="button"
                                        className={styles.thumbRemove}
                                        aria-label={`画像 ${i + 1} を削除`}
                                        onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                                    >
                                        ×
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: "none" }}
                        onChange={(e) => {
                            void addFiles(Array.from(e.target.files ?? []))
                            e.target.value = ""
                        }}
                    />
                </div>
            </div>

            <label className={styles.field}>
                <span className={styles.label}>操作内容（構造型ではこれがタイトルになります。例: 格納先: EC → O_cart_item）</span>
                <textarea
                    className={styles.textarea}
                    style={{ minHeight: 48 }}
                    value={operation}
                    onChange={(e) => setOperation(e.target.value)}
                />
            </label>

            <label className={styles.field}>
                <span className={styles.label}>
                    コメント（設計根拠）<span className={styles.required}>*</span>
                </span>
                <textarea
                    ref={commentRef}
                    className={styles.textarea}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    onKeyDown={(e) => {
                        // Ctrl+Enter で保存（新規は続けて次へ）
                        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                            e.preventDefault()
                            void submit(isNew)
                        }
                    }}
                />
            </label>

            {error && <span className={styles.error}>{error}</span>}

            <div className={styles.actions}>
                <button type="button" className={styles.btnSecondary} onClick={onClose} disabled={saving}>
                    {isNew ? "閉じる" : "キャンセル"}
                </button>
                {isNew && (
                    <button type="button" className={styles.btnSecondary} onClick={() => void submit(false)} disabled={saving}>
                        保存して閉じる
                    </button>
                )}
                <button
                    type="button"
                    className={styles.btnPrimary}
                    onClick={() => void submit(isNew)}
                    disabled={saving}
                    title={isNew ? "Ctrl+Enter" : undefined}
                >
                    {saving ? "保存中…" : isNew ? "保存して次のステップへ" : "保存"}
                </button>
            </div>
        </aside>
    )
}
