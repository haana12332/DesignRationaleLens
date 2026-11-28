import Markdown from "react-markdown"
import remarkGfm from "remark-gfm"

import { resolveApiUrl } from "@/infra/apiClient"

import * as styles from "./MarkdownView.css"

type Props = {
    source: string
    /** 本文が空のときに表示する文 */
    emptyText?: string
}

/**
 * Markdown を表示する。
 * 表・チェックリスト・取り消し線など GitHub 形式の記法（remark-gfm）にも対応する。
 * 生の HTML は表示しない（react-markdown の既定）ので、本文に書かれたスクリプトは実行されない。
 */
export function MarkdownView({ source, emptyText = "本文はまだありません" }: Props) {
    if (source.trim() === "") {
        return <p className={`${styles.markdown} ${styles.empty}`}>{emptyText}</p>
    }
    return (
        <div className={styles.markdown}>
            <Markdown
                remarkPlugins={[remarkGfm]}
                components={{
                    // 外部リンクは新しいタブで開く
                    a: ({ href, children }) => (
                        <a href={href} target="_blank" rel="noreferrer noopener">{children}</a>
                    ),
                    // 挿入した画像（/api/requirement-images/...）は接続先に合わせる。クリックで原寸を新しいタブに開く
                    img: ({ src, alt }) => {
                        if (typeof src !== "string" || src === "") return <span className={styles.imagePending}>{alt}</span>
                        const url = resolveApiUrl(src)
                        return (
                            <a href={url} target="_blank" rel="noreferrer noopener" className={styles.imageLink}>
                                <img src={url} alt={alt ?? ""} loading="lazy" />
                            </a>
                        )
                    },
                }}
            >
                {source}
            </Markdown>
        </div>
    )
}
