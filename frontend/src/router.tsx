import { createBrowserRouter } from "react-router"

import { canvasUseCases } from "./application/canvas"
import { guiElementUseCases } from "./application/guiElement"
import { layerTreeUseCases } from "./application/layerTree"
import { prototypeUseCases } from "./application/prototype"
import { ROUTES } from "./routes"
import { HomePage, DesignPage, RequirementsPage, PrototypePage } from "./presentation"

// router にはパターン（"/design/:verification_id"）をそのまま登録する
// 各ページが使うユースケースは、ここで組み立てて渡す
export const router = createBrowserRouter([
    { path: ROUTES.home, element: <HomePage /> },
    {
        path: ROUTES.design,
        element: <DesignPage canvasUseCases={canvasUseCases} guiElementUseCases={guiElementUseCases} layerTreeUseCases={layerTreeUseCases} prototypeUseCases={prototypeUseCases} />,
    },
    { path: ROUTES.requirements, element: <RequirementsPage /> },
    {
        path: ROUTES.prototype,
        element: <PrototypePage guiElementUseCases={guiElementUseCases} prototypeUseCases={prototypeUseCases} />,
    },
])
