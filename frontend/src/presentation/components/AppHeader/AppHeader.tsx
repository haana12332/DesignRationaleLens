import { useQuery } from "@tanstack/react-query"
import { useEffect } from "react"
import type { ReactNode } from "react"
import { Link, NavLink, useParams } from "react-router"

import { fetchProjects } from "@/infra/projectApi"
import { paths } from "@/routes"
import * as styles from "./AppHeader.css"

type Props = {
    /** 右端に置くページ固有のボタンなど */
    actions?: ReactNode
}

const LAST_PROJECT_KEY = "drl:lastProjectId"

/** 最後に開いたプロジェクト。ホームからも設計・要件定義へ移れるようにするため */
function readLastProject(): string | null {
    try {
        return localStorage.getItem(LAST_PROJECT_KEY)
    } catch {
        return null
    }
}

function writeLastProject(id: string) {
    try {
        localStorage.setItem(LAST_PROJECT_KEY, id)
    } catch {
        // プライベートモードなど。覚えられなくても困らない
    }
}

const navClass = ({ isActive }: { isActive: boolean }) =>
    `${styles.navItem} ${isActive ? styles.navItemActive : ""}`

/**
 * 全ページ共通のヘッダー。ホーム・設計・要件定義を行き来する。
 * URL の :verification_id を今のプロジェクトとして使い、
 * プロジェクトを開いていないとき（ホーム）は最後に開いたプロジェクトへのリンクにする。
 */
export function AppHeader({ actions }: Props) {
    const { verification_id: routeProjectId } = useParams<{ verification_id: string }>()

    const { data: projects } = useQuery({ queryKey: ["projects"], queryFn: fetchProjects })

    useEffect(() => {
        if (routeProjectId) writeLastProject(routeProjectId)
    }, [routeProjectId])

    // 最後に開いたプロジェクトが削除されていたら使わない
    const lastProjectId = readLastProject()
    const fallbackId = lastProjectId && projects?.some((p) => p.id === lastProjectId) ? lastProjectId : null
    const projectId = routeProjectId ?? fallbackId
    const project = projects?.find((p) => p.id === projectId)

    function projectLink(label: string, to: (id: string) => string) {
        if (!projectId) {
            return (
                <span className={`${styles.navItem} ${styles.navItemDisabled}`} title="プロジェクトを開くと移動できます">
                    {label}
                </span>
            )
        }
        return <NavLink className={navClass} to={to(projectId)}>{label}</NavLink>
    }

    return (
        <header className={styles.header}>
            <Link className={styles.brand} to={paths.home()}>
                <span className={styles.brandName}>DesignRationaleLens</span>
                {project && <span className={styles.projectName}>/ {project.name}</span>}
            </Link>

            <nav className={styles.nav} aria-label="ページ">
                {/* <NavLink className={navClass} to={paths.home()} end>ホーム</NavLink> */}
                {projectLink("レビュー依頼書", paths.requirements)}
                {projectLink("UI設計", paths.design)}
            </nav>

            <div className={styles.spacer} />
            {actions && <div className={styles.actions}>{actions}</div>}
        </header>
    )
}
