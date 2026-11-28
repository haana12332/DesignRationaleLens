import { createContext, useContext } from "react"

import type { Measurement } from "@/domain/designDecision"

export type MeasurementContextValue = {
    /** メジャーの起点・終点に選べるレイヤー（設計根拠の対象と同じページ） */
    layerOptions: { id: string; label: string }[]
    /** 新しいメジャーの起点（設計根拠の対象のレイヤー） */
    defaultFromId: string | null
    /** owner ごとに、キャンバスに出すメジャーを決める（null で消す） */
    show: (owner: string, measurements: readonly Measurement[] | null) => void
}

export const MeasurementContext = createContext<MeasurementContextValue | null>(null)

/** メジャーを出す・編集するための窓口。MeasurementScope の外では null */
export function useMeasurementContext(): MeasurementContextValue | null {
    return useContext(MeasurementContext)
}
