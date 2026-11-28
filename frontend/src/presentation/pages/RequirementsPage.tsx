import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import type { ClipboardEvent, DragEvent, KeyboardEvent } from "react"
import { useParams, useSearchParams } from "react-router"

import type { Requirement } from "@/infra/requirementApi"
import { createRequirement, deleteRequirement, fetchRequirements, updateRequirement } from "@/infra/requirementApi"
import { uploadRequirementImage } from "@/infra/requirementImageApi"
import { AppHeader } from "@/presentation/components/AppHeader"
import { Sidebar, SidebarItem, sidebarLayoutClass } from "@/presentation/components/Sidebar"
import { MarkdownView } from "@/presentation/features/MarkdownView"
import { imageMarkdown, insertBlock, uploadingPlaceholder } from "@/presentation/utils/markdownImage"
import { ACCEPTED_IMAGE_TYPES, prepareDocumentImage } from "@/presentation/utils/prepareDocumentImage"
import * as styles from "./RequirementsPage.css"

/** 編集中の内容。id が null なら新規作成 */
type Draft = { id: string | null; title: string; description: string; original: { title: string; description: string } }

const PLACEHOLDER = `Markdown で記述できます。例:

## 目的
学生が大学グッズを購入できるようにする。

## 機能要件
- [ ] 商品詳細を表示できる
- [ ] カートに追加できる

| 項目 | 内容 |
| --- | --- |
| 対象 | 在学生 |

画像は「画像を挿入」ボタン、貼り付け（Ctrl+V）、ドラッグ＆ドロップで入れられます。`

const formatDate = (iso: string) =>
    new Date(iso).toLocaleString("ja-JP", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })

/**
 * 要件定義ページ（/requirements/:verification_id）。
 * プロジェクトの要件定義書（タイトル + Markdown の本文）を一覧・閲覧・作成・編集する。
 * 表示中の文書は ?doc=<id> で URL に残るので、リンクで共有できる。
 */
export function RequirementsPage() {
    const { verification_id: projectId = "" } = useParams<{ verification_id: string }>()
    const [searchParams, setSearchParams] = useSearchParams()
    const queryClient = useQueryClient()
    const queryKey = ["requirements", projectId]

    const [draft, setDraft] = useState<Draft | null>(null)
    const [error, setError] = useState<string | null>(null)
    const titleRef = useRef<HTMLInputElement>(null)
    const textareaRef = useRef<HTMLTextAreaElement>(null)
    const imageInputRef = useRef<HTMLInputElement>(null)
    // アップロード中の画像の数（0 になるまで保存しない）
    const [uploading, setUploading] = useState(0)
    const [dragOver, setDragOver] = useState(false)
    const placeholderSeq = useRef(0)

    const { data: requirements = [], isLoading, isError } = useQuery({
        queryKey,
        queryFn: () => fetchRequirements(projectId),
        enabled: projectId !== "",
    })

    // URL で指定された文書。なければ先頭
    const selected = requirements.find((r) => r.id === searchParams.get("doc")) ?? requirements[0] ?? null
    const dirty = draft !== null && (draft.title !== draft.original.title || draft.description !== draft.original.description)

    // 保存していない変更があるときは、タブを閉じる前に確認する
    useEffect(() => {
        if (!dirty) return
        const handler = (e: BeforeUnloadEvent) => e.preventDefault()
        window.addEventListener("beforeunload", handler)
        return () => window.removeEventListener("beforeunload", handler)
    }, [dirty])

    const saveMutation = useMutation({
        mutationFn: async (d: Draft): Promise<Requirement> => {
            const input = { title: d.title.trim(), description: d.description }
            return d.id === null ? createRequirement(projectId, input) : updateRequirement(d.id, input)
        },
        onSuccess: (saved) => {
            setDraft(null)
            setError(null)
            setSearchParams({ doc: saved.id })
            void queryClient.invalidateQueries({ queryKey })
        },
        onError: (err) => {
            console.error("[RequirementsPage] 保存に失敗:", err)
            setError("保存できませんでした。migrations/006_create_requirements.sql が実行済みか確認してください。")
        },
    })

    const deleteMutation = useMutation({
        mutationFn: (id: string) => deleteRequirement(id),
        onSuccess: () => {
            setSearchParams({})
            void queryClient.invalidateQueries({ queryKey })
        },
        onError: () => setError("削除できませんでした。"),
    })

    /** 保存していない変更を捨ててよいか確認する */
    function confirmDiscard(): boolean {
        return !dirty || window.confirm("保存していない変更があります。破棄してよいですか？")
    }

    function startCreate() {
        if (!confirmDiscard()) return
        setDraft({ id: null, title: "", description: "", original: { title: "", description: "" } })
        setTimeout(() => titleRef.current?.focus(), 0)
    }

    function startEdit(r: Requirement) {
        setDraft({ id: r.id, title: r.title, description: r.description, original: { title: r.title, description: r.description } })
    }

    function select(id: string) {
        if (draft && !confirmDiscard()) return
        setDraft(null)
        setSearchParams({ doc: id })
    }

    // 保存中の二重送信を防ぐ（isPending は次の描画まで更新されないため ref で持つ）
    const savingRef = useRef(false)

    function save() {
        if (!draft || draft.title.trim() === "" || savingRef.current || uploading > 0) return
        savingRef.current = true
        saveMutation.mutate(draft, { onSettled: () => { savingRef.current = false } })
    }

    function cancel() {
        if (confirmDiscard()) setDraft(null)
    }

    function handleDelete(r: Requirement) {
        if (window.confirm(`「${r.title}」を削除します。よろしいですか？`)) deleteMutation.mutate(r.id)
    }

    /** Ctrl/Cmd+S で保存、Tab でインデント */
    function handleEditorKeyDown(e: KeyboardEvent<HTMLElement>) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault()
            save()
        }
    }

    // Ctrl/Cmd+S は親の handleEditorKeyDown が受けるので、ここでは Tab だけを扱う
    function handleTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Tab" && !e.shiftKey && draft) {
            e.preventDefault()
            const el = e.currentTarget
            const { selectionStart: start, selectionEnd: end } = el
            const next = draft.description.slice(0, start) + "  " + draft.description.slice(end)
            setDraft({ ...draft, description: next })
            requestAnimationFrame(() => el.setSelectionRange(start + 2, start + 2))
        }
    }

    // ---- 画像の挿入 ----

    /**
     * 画像をカーソル位置に挿入する。先に「アップロード中…」の仮の行を入れ、送信が終わったら画像の Markdown に置き換える。
     * 失敗したら仮の行を消してエラーを出す。
     */
    function insertImages(files: File[]) {
        const images = files.filter((f) => (ACCEPTED_IMAGE_TYPES as readonly string[]).includes(f.type))
        if (images.length === 0) {
            if (files.length > 0) setError("PNG・JPEG・WebP・GIF の画像だけ挿入できます。")
            return
        }
        if (!draft) return

        const el = textareaRef.current
        const start = el?.selectionStart ?? draft.description.length
        const end = el?.selectionEnd ?? start
        const items = images.map((file) => ({ file, placeholder: uploadingPlaceholder(++placeholderSeq.current, file.name) }))
        const { text, cursor } = insertBlock(draft.description, start, end, items.map((i) => i.placeholder).join("\n\n"))
        setDraft({ ...draft, description: text })
        requestAnimationFrame(() => {
            el?.focus()
            el?.setSelectionRange(cursor, cursor)
        })

        setError(null)
        setUploading((n) => n + items.length)
        for (const { file, placeholder } of items) {
            void (async () => {
                let replacement = ""
                try {
                    const prepared = await prepareDocumentImage(file)
                    const saved = await uploadRequirementImage(projectId, { ...prepared, fileName: file.name })
                    replacement = imageMarkdown(file.name, saved.url)
                } catch (err) {
                    console.error("[RequirementsPage] 画像の挿入に失敗:", err)
                    const body = (err as { body?: { error?: unknown } }).body
                    const reason = typeof body?.error === "string" ? body.error : (err as Error).message
                    setError(`「${file.name}」を挿入できませんでした（${reason}）。migrations/019_requirement_images.sql が実行済みか確認してください。`)
                } finally {
                    // 編集をやめていたら何もしない
                    setDraft((d) => (d ? { ...d, description: d.description.replace(placeholder, replacement) } : d))
                    setUploading((n) => n - 1)
                }
            })()
        }
    }

    function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
        const files = Array.from(e.clipboardData.files)
        if (files.length === 0) return
        e.preventDefault()
        insertImages(files)
    }

    function handleDragOver(e: DragEvent<HTMLTextAreaElement>) {
        if (!e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        e.dataTransfer.dropEffect = "copy"
        if (!dragOver) setDragOver(true)
    }

    function handleDrop(e: DragEvent<HTMLTextAreaElement>) {
        setDragOver(false)
        const files = Array.from(e.dataTransfer.files)
        if (files.length === 0) return
        e.preventDefault()
        // カーソルのある位置に挿入する（落とした位置ではない）
        insertImages(files)
    }

    // ---- 表示 ----

    function renderMain() {
        if (draft) {
            return (
                <div className={styles.main} onKeyDown={handleEditorKeyDown}>
                    <div className={styles.editorBar}>
                        <input
                            ref={titleRef}
                            className={styles.titleInput}
                            placeholder="タイトル"
                            value={draft.title}
                            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                        />
                        {dirty && <span className={styles.dirtyMark}>● 未保存</span>}
                        <button className={styles.ghostButton} onClick={cancel}>キャンセル</button>
                        <button
                            className={styles.primaryButton}
                            onClick={save}
                            disabled={draft.title.trim() === "" || saveMutation.isPending || uploading > 0}
                            title={uploading > 0 ? "画像のアップロードが終わるまで保存できません" : "Ctrl+S"}
                        >
                            {saveMutation.isPending ? "保存中…" : uploading > 0 ? `画像を送信中（${uploading}）…` : "保存"}
                        </button>
                    </div>
                    <div className={styles.split}>
                        <div className={styles.pane}>
                            <div className={styles.paneLabel}>
                                <span>Description（Markdown）</span>
                                <button
                                    type="button"
                                    className={styles.paneButton}
                                    onClick={() => imageInputRef.current?.click()}
                                    title="貼り付け（Ctrl+V）やドラッグ＆ドロップでも挿入できます"
                                >
                                    🖼 画像を挿入
                                </button>
                                <input
                                    ref={imageInputRef}
                                    type="file"
                                    accept={ACCEPTED_IMAGE_TYPES.join(",")}
                                    multiple
                                    hidden
                                    onChange={(e) => {
                                        insertImages(Array.from(e.target.files ?? []))
                                        e.target.value = ""
                                    }}
                                />
                            </div>
                            <textarea
                                ref={textareaRef}
                                className={`${styles.textarea}${dragOver ? ` ${styles.textareaDragOver}` : ""}`}
                                placeholder={PLACEHOLDER}
                                value={draft.description}
                                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                                onKeyDown={handleTextareaKeyDown}
                                onPaste={handlePaste}
                                onDragOver={handleDragOver}
                                onDragLeave={() => setDragOver(false)}
                                onDrop={handleDrop}
                                spellCheck={false}
                            />
                        </div>
                        <div className={styles.pane}>
                            <div className={styles.paneLabel}>プレビュー</div>
                            <div className={styles.preview}>
                                <MarkdownView source={draft.description} />
                            </div>
                        </div>
                    </div>
                </div>
            )
        }

        if (isLoading) return <p className={styles.message}>読み込み中…</p>
        if (isError) {
            return (
                <p className={styles.message}>
                    要件定義書を読み込めませんでした。<br />
                    migrations/006_create_requirements.sql が実行済みか確認してください。
                </p>
            )
        }
        if (!selected) {
            return (
                <div className={styles.message}>
                    <p>要件定義書がまだありません。</p>
                    <button className={styles.primaryButton} onClick={startCreate}>+ 要件定義書を作成</button>
                </div>
            )
        }

        return (
            <div className={styles.viewer}>
                <article className={styles.article}>
                    <header className={styles.articleHeader}>
                        <div className={styles.articleTitleBlock}>
                            <h1 className={styles.articleTitle}>{selected.title}</h1>
                            <div className={styles.articleMeta}>最終更新 {formatDate(selected.updatedAt)}</div>
                        </div>
                        <div className={styles.articleActions}>
                            <button className={styles.ghostButton} onClick={() => startEdit(selected)}>編集</button>
                            <button className={styles.dangerButton} onClick={() => handleDelete(selected)}>削除</button>
                        </div>
                    </header>
                    <MarkdownView source={selected.description} />
                </article>
            </div>
        )
    }

    return (
        <div className={styles.page}>
            <AppHeader />

            {error && <div className={styles.errorBanner}>{error}</div>}

            <div className={sidebarLayoutClass}>
                <Sidebar label="要件定義書" action={{ label: "+ 新規作成", onClick: startCreate }}>
                    {requirements.map((r) => (
                        <SidebarItem
                            key={r.id}
                            title={r.title}
                            meta={formatDate(r.updatedAt)}
                            active={draft ? draft.id === r.id : selected?.id === r.id}
                            onClick={() => select(r.id)}
                        />
                    ))}
                    {draft?.id === null && (
                        <SidebarItem title={draft.title.trim() || "（新しい要件定義書）"} meta="未保存" active />
                    )}
                </Sidebar>

                {renderMain()}
            </div>
        </div>
    )
}
