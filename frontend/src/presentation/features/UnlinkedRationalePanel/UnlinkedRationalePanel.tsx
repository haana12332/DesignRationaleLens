import { DESIGN_DECISION_TYPES } from "@/domain/designDecision"
import { useUnlinkedRationales, useLinkRationale } from "@/presentation/hooks/useRationales"

import * as styles from "./UnlinkedRationalePanel.css"

type Props = {
    projectId: string
    targetLayer: string
    layerNodeId: string
}

function decisionLabel(code: string): string {
    return DESIGN_DECISION_TYPES.find((d) => d.code === code)?.name ?? code
}

export function UnlinkedRationalePanel({ projectId, targetLayer, layerNodeId }: Props) {
    const { data: rationales, isLoading } = useUnlinkedRationales(projectId, targetLayer)
    const linkMutation = useLinkRationale()

    function handleLink(rationaleId: string) {
        linkMutation.mutate({ id: rationaleId, layerNodeId })
    }

    const layerLabel: Record<string, string> = {
        page: "ページ層",
        template: "テンプレート層",
        organism: "有機体層",
        molecule: "分子層",
        atom: "原子層",
    }

    return (
        <div className={styles.panel} data-log-region="unlinked-rationales">
            <div className={styles.header}>
                未紐づけの設計根拠（{layerLabel[targetLayer] ?? targetLayer}）
                {rationales && rationales.length > 0 && ` ${rationales.length}件`}
            </div>
            <div className={styles.list}>
                {isLoading && <div className={styles.emptyNote}>読み込み中…</div>}
                {!isLoading && (!rationales || rationales.length === 0) && (
                    <div className={styles.emptyNote}>この層の未紐づけ設計根拠はありません</div>
                )}
                {rationales?.map((r) => (
                    <div
                        key={r.id}
                        className={styles.item}
                        data-log-id={`unlinked-rationale:${r.id}`}
                        onClick={() => handleLink(r.id)}
                        title="クリックしてこのコンポーネントに紐づける"
                    >
                        <span className={styles.typeLabel}>{decisionLabel(r.determineType)}</span>
                        <span className={styles.itemContent}>{r.content}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}
