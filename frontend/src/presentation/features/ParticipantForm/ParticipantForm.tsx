import { useState } from "react"
import type { FormEvent } from "react"

import type { Grade, ParticipantProfile } from "@/domain/experiment"
import { GRADES } from "@/domain/experiment"

import * as styles from "./ParticipantForm.css"

type Props = {
    onSubmit: (participantId: string, profile: ParticipantProfile) => void
}

/** 被験者情報の入力欄。ホームで 1 回だけ入力し、その被験者の全課題で使う */
export function ParticipantForm({ onSubmit }: Props) {
    const [participantId, setParticipantId] = useState("")
    const [affiliation, setAffiliation] = useState("")
    const [grade, setGrade] = useState<Grade | "">("")
    const [designWork, setDesignWork] = useState<"yes" | "no" | "">("")
    const [uiYears, setUiYears] = useState("")

    const years = Number(uiYears)
    const yearsValid = uiYears.trim() !== "" && Number.isFinite(years) && years >= 0 && years <= 100
    const canSubmit =
        participantId.trim() !== "" && affiliation.trim() !== "" && grade !== "" && designWork !== "" && yearsValid

    function handleSubmit(e: FormEvent) {
        e.preventDefault()
        if (!canSubmit) return
        onSubmit(participantId.trim(), {
            affiliation: affiliation.trim(),
            grade,
            hasDesignWorkExperience: designWork === "yes",
            uiDesignYears: years,
        })
    }

    return (
        <form className={styles.form} onSubmit={handleSubmit} aria-label="被験者情報">
            <div className={styles.grid}>
                <label className={styles.field}>
                    <span className={styles.label}>被験者 ID</span>
                    <input
                        className={styles.input}
                        value={participantId}
                        onChange={(e) => setParticipantId(e.target.value)}
                        placeholder="例: P01"
                        autoComplete="off"
                    />
                </label>
                <label className={styles.field}>
                    <span className={styles.label}>所属</span>
                    <input
                        className={styles.input}
                        value={affiliation}
                        onChange={(e) => setAffiliation(e.target.value)}
                        placeholder="例: 〇〇大学 〇〇学部 〇〇研究室"
                        autoComplete="off"
                    />
                </label>
                <label className={styles.field}>
                    <span className={styles.label}>学年</span>
                    <select className={styles.input} value={grade} onChange={(e) => setGrade(e.target.value as Grade | "")}>
                        <option value="" disabled>選択してください</option>
                        {GRADES.map((g) => (
                            <option key={g} value={g}>{g}</option>
                        ))}
                    </select>
                </label>
                <fieldset className={styles.fieldset}>
                    <legend className={styles.label}>デザイン系の業務経験</legend>
                    <div className={styles.radioRow}>
                        {(["yes", "no"] as const).map((v) => (
                            <label key={v} className={styles.radioLabel}>
                                <input
                                    type="radio"
                                    name="design-work"
                                    value={v}
                                    checked={designWork === v}
                                    onChange={() => setDesignWork(v)}
                                />
                                {v === "yes" ? "あり" : "なし"}
                            </label>
                        ))}
                    </div>
                </fieldset>
                <label className={styles.field}>
                    <span className={styles.label}>UI 設計の経験年数（年）</span>
                    <input
                        className={styles.input}
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        inputMode="decimal"
                        value={uiYears}
                        onChange={(e) => setUiYears(e.target.value)}
                        placeholder="経験がなければ 0"
                    />
                </label>
            </div>
            <div className={styles.actions}>
                <button type="submit" className={styles.submit} disabled={!canSubmit}>
                    登録して始める
                </button>
            </div>
        </form>
    )
}
