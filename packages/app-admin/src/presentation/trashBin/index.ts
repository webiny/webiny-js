export { TrashBinFeature } from "./feature.js";
export {
    TrashBinPresenter,
    type ITrashBinPresenter,
    type ITrashBinPresenterConfig,
    type ITrashBinViewModel,
    type ITrashBinActions
} from "./abstractions.js";
export * from "~/features/trashBin/index.js";
export { TrashBinOverlay } from "./components/TrashBinOverlay.js";
export { TrashBinConfigs } from "./components/TrashBinConfigs.js";
export { TrashBinListConfig, useTrashBinListConfig } from "./configs/index.js";
export {
    useTrashBinPresenter,
    useTrashBinItem,
    useDeleteTrashBinItem,
    useRestoreTrashBinItem
} from "./hooks/index.js";
