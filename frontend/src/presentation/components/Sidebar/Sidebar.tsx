import type { KeyboardEvent, MouseEvent, ReactNode } from "react"

import * as styles from "./Sidebar.css"

type SidebarProps = {
    /** 上部の全幅ボタン（「+ 新規作成」「Import SVG」など） */
    action?: { label: string; onClick: () => void; disabled?: boolean }
    /** 一覧の名前（スクリーンリーダー用） */
    label: string
    /** 操作ログで使う領域名（data-log-region） */
    logRegion?: string
    children: ReactNode
}

/**
 * 左サイドバー（要件定義・設計で共通）。
 * 上に全幅のボタン、その下にスクロールする一覧を置く。中身は SidebarItem を並べる。
 */
export function Sidebar({ action, label, logRegion, children }: SidebarProps) {
    return (
        <aside className={styles.sidebar} data-log-region={logRegion}>
            {action && (
                <div className={styles.header}>
                    <button className={styles.actionButton} onClick={action.onClick} disabled={action.disabled}>
                        {action.label}
                    </button>
                </div>
            )}
            <nav className={styles.list} aria-label={label}>
                {children}
            </nav>
        </aside>
    )
}

type SidebarItemProps = {
    title: string
    /** タイトルの下の小さい文字（日付など） */
    meta?: string
    /** 選択中 */
    active?: boolean
    /** 選択中の項目に関係する（薄く色を付ける） */
    related?: boolean
    /** タイトルを強調色にする（例: 判断型の設計根拠が付いたレイヤー） */
    marked?: boolean
    /** 入れ子の深さ（ツリー表示用） */
    depth?: number
    /**
     * ツリーの開閉トグル（ツリー表示用）。
     * - { expanded, onToggle } … 子を持つ項目。右向き／下向きの矢印を出す。押しても項目は選択されない
     * - null … 子を持たない項目。矢印の幅だけ空けて名前の位置をそろえる
     * - 省略 … ツリーでない一覧。何も置かない
     */
    toggle?: { expanded: boolean; onToggle: () => void } | null
    /** タイトルの前に置くもの（バッジなど） */
    leading?: ReactNode
    /** タイトルの後ろに常に置くもの（印など） */
    trailing?: ReactNode
    /** ホバー中・選択中だけ見せるボタン。クリックしても項目は選択されない */
    actions?: { label: string; icon: string; onClick: () => void }[]
    /** 省略すると選択できない（表示だけの）項目になる */
    onClick?: () => void
}

/** サイドバーの 1 行 */
export function SidebarItem({ title, meta, active, related, marked, depth = 0, toggle, leading, trailing, actions, onClick }: SidebarItemProps) {
    const className = [
        styles.item,
        active ? styles.itemActive : related ? styles.itemRelated : "",
        onClick ? "" : styles.itemStatic,
    ].join(" ")

    // 中にボタンを置けるよう <button> ではなく role="button" にする
    function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
        if (onClick && e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault()
            onClick()
        }
    }

    return (
        <div
            className={className}
            style={toggle !== undefined ? { paddingLeft: 4 + depth * 14 } : depth > 0 ? { paddingLeft: 14 + depth * 14 } : undefined}
            role={onClick ? "button" : undefined}
            tabIndex={onClick ? 0 : undefined}
            aria-pressed={onClick ? Boolean(active) : undefined}
            aria-expanded={toggle ? toggle.expanded : undefined}
            onClick={onClick}
            onKeyDown={handleKeyDown}
        >
            {toggle !== undefined &&
                (toggle ? (
                    <button
                        type="button"
                        className={styles.toggleButton}
                        aria-label={toggle.expanded ? "折りたたむ" : "展開する"}
                        title={toggle.expanded ? "折りたたむ" : "展開する"}
                        // 開閉だけ行い、行の選択（親の onClick / onKeyDown）には伝えない
                        onClick={(e: MouseEvent) => {
                            e.stopPropagation()
                            toggle.onToggle()
                        }}
                        onKeyDown={(e: KeyboardEvent) => e.stopPropagation()}
                    >
                        <span className={toggle.expanded ? styles.toggleArrowExpanded : styles.toggleArrow}>▶</span>
                    </button>
                ) : (
                    <span className={styles.toggleSpacer} />
                ))}
            {leading && <span className={styles.itemSide}>{leading}</span>}
            <div className={styles.itemBody}>
                <div className={marked ? `${styles.itemTitle} ${styles.itemTitleMarked}` : styles.itemTitle} title={title}>{title}</div>
                {meta && <div className={styles.itemMeta}>{meta}</div>}
            </div>
            {trailing && <span className={styles.itemSide}>{trailing}</span>}
            {actions && actions.length > 0 && (
                <span className={styles.itemActions}>
                    {actions.map((a) => (
                        <button
                            key={a.label}
                            className={styles.iconButton}
                            title={a.label}
                            aria-label={a.label}
                            onClick={(e: MouseEvent) => {
                                e.stopPropagation()
                                a.onClick()
                            }}
                        >
                            {a.icon}
                        </button>
                    ))}
                </span>
            )}
        </div>
    )
}

/** 一覧が空のときの案内 */
export function SidebarEmpty({ children }: { children: ReactNode }) {
    return <p className={styles.empty}>{children}</p>
}
