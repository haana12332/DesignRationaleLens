import { useSyncExternalStore } from "react"

import type { Participant } from "@/domain/experiment"
import { loadParticipant, subscribeParticipant } from "@/infra/participantStore"

/** いま実験中の被験者（ホームで登録したもの）。未登録なら null */
export function useParticipant(): Participant | null {
    return useSyncExternalStore(subscribeParticipant, loadParticipant, () => null)
}
