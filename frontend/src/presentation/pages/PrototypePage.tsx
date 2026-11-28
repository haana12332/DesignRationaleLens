import { useQuery } from "@tanstack/react-query"
import { useMemo } from "react"
import { useParams, useSearchParams } from "react-router"

import type { GuiElementUseCases } from "@/application/guiElement"
import type { PrototypeUseCases } from "@/application/prototype"
import { EMPTY_PROTOTYPE } from "@/domain/prototype"
import { fetchGuiArtifacts, restoreLayerNodes } from "@/infra/guiArtifactApi"
import { fetchPrototype } from "@/infra/prototypeApi"
import { PrototypePlayer } from "@/presentation/features/PrototypePlayer"
import { useLayerBBoxes } from "@/presentation/hooks/useLayerBBoxes"
import { paths } from "@/routes"

type Props = {
    guiElementUseCases: GuiElementUseCases
    prototypeUseCases: PrototypeUseCases
}

const messageStyle = {
    position: "fixed",
    inset: 0,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    background: "#141414",
    color: "#8c8c8c",
    fontSize: 13,
} as const

/**
 * プロトタイプのプレビューページ（/prototype/:verification_id?start=<成果物ID>）。
 * 設計ページで作った GUI とプロトタイプ設定を読み込み、実際に操作できる形で表示する。
 */
export function PrototypePage({ guiElementUseCases, prototypeUseCases }: Props) {
    const { verification_id: projectId = "" } = useParams<{ verification_id: string }>()
    const [searchParams] = useSearchParams()
    const editorHref = paths.design(projectId)

    const artifactsQuery = useQuery({
        queryKey: ["gui-artifacts", projectId],
        queryFn: () => fetchGuiArtifacts(projectId),
        enabled: projectId !== "",
    })
    const prototypeQuery = useQuery({
        queryKey: ["prototype", projectId],
        queryFn: () => fetchPrototype(projectId),
        enabled: projectId !== "",
    })

    const { elements, layerNodes } = useMemo(() => {
        const artifacts = artifactsQuery.data ?? []
        return {
            elements: artifacts
                .map((a) => guiElementUseCases.restoreGuiArtifact(a))
                .filter((el): el is NonNullable<typeof el> => el !== null),
            layerNodes: artifacts.flatMap(restoreLayerNodes),
        }
    }, [artifactsQuery.data, guiElementUseCases])

    const prototype = useMemo(
        () => prototypeUseCases.pruneDangling(
            prototypeQuery.data?.state ?? EMPTY_PROTOTYPE,
            elements.map((e) => e.id),
            layerNodes.map((n) => n.id),
        ),
        [prototypeQuery.data, elements, layerNodes, prototypeUseCases],
    )

    const bboxes = useLayerBBoxes(elements, layerNodes)

    if (artifactsQuery.isLoading || prototypeQuery.isLoading) {
        return <div style={messageStyle}>読み込み中…</div>
    }
    if (artifactsQuery.isError) {
        return (
            <div style={messageStyle}>
                GUI 成果物を読み込めませんでした。
                <a href={editorHref} style={{ color: "#18a0fb" }}>エディタに戻る</a>
            </div>
        )
    }
    if (elements.length === 0) {
        return (
            <div style={messageStyle}>
                プレビューできるページがありません。設計ページで SVG をインポートしてください。
                <a href={editorHref} style={{ color: "#18a0fb" }}>エディタに戻る</a>
            </div>
        )
    }

    const requested = searchParams.get("start")
    const startArtifactId = elements.some((e) => e.id === requested) ? requested! : elements[0].id

    return (
        <PrototypePlayer
            // 開始ページが変わったら履歴ごと作り直す
            key={startArtifactId}
            elements={elements}
            layerNodes={layerNodes}
            bboxes={bboxes}
            prototype={prototype}
            startArtifactId={startArtifactId}
            editorHref={editorHref}
        />
    )
}
