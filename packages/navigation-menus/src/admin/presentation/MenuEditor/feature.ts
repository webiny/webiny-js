import { createFeature } from "@webiny/feature/admin";
import { MenuEditorPresenter as Abstraction } from "./abstractions.js";
import { MenuEditorPresenter } from "./MenuEditorPresenter.js";
import { BuildStatusPresenter } from "./BuildStatus/BuildStatusPresenter.js";
import { RevisionsPresenter } from "./Revisions/RevisionsPresenter.js";
import { GeneratedRowsPresenter } from "./GeneratedRows/GeneratedRowsPresenter.js";
import { NodeFormPresenter } from "./NodeForm/NodeFormPresenter.js";
import { ListPreviewPresenter } from "./ListPreview/ListPreviewPresenter.js";
import { MenuSettingsPresenter } from "./MenuSettings/MenuSettingsPresenter.js";
import { CopyEditorPresenter } from "./CopyEditor/CopyEditorPresenter.js";
import { LanguageCopiesPresenterFeature } from "../LanguageCopies/feature.js";
import { DuplicateMenuPresenterFeature } from "../Lifecycle/DuplicateMenu/feature.js";
import { DetachCopyPresenterFeature } from "../Lifecycle/DetachCopy/feature.js";
import { DeleteMenuPresenterFeature } from "../Lifecycle/DeleteMenu/feature.js";
import { DescribeNodeTypeRepository } from "~/admin/features/DescribeNodeType/DescribeNodeTypeRepository.js";
import { ListSettingPlaceholdersRepository } from "~/admin/features/ListSettingPlaceholders/ListSettingPlaceholdersRepository.js";
import { ListFolderOptionsRepository } from "~/admin/features/ListFolderOptions/ListFolderOptionsRepository.js";

// Transient (Decision 22): every `useFeature` resolve is a new editor, so views never share state.
// The describe and folder repositories are singletons of the editor's child container: their
// caches last one editor visit (7c review I5); so is the placeholders repository (the URL template input).
export const MenuEditorPresenterFeature = createFeature({
    name: "NavigationMenus/MenuEditorPresenter",
    register(container) {
        container.register(BuildStatusPresenter);
        container.register(RevisionsPresenter);
        container.register(GeneratedRowsPresenter);
        container.register(NodeFormPresenter);
        container.register(ListPreviewPresenter);
        container.register(MenuSettingsPresenter);
        container.register(CopyEditorPresenter);
        LanguageCopiesPresenterFeature.register(container);
        // The locked identifier's "Duplicate as new menu" (7e Decision 13).
        DuplicateMenuPresenterFeature.register(container);
        // The menu actions' "Detach" of a copy (A63).
        DetachCopyPresenterFeature.register(container);
        // The menu actions' "Delete menu" (Decision 1).
        DeleteMenuPresenterFeature.register(container);
        container.register(MenuEditorPresenter);
        container.register(DescribeNodeTypeRepository).inSingletonScope();
        container.register(ListFolderOptionsRepository).inSingletonScope();
        container.register(ListSettingPlaceholdersRepository).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
