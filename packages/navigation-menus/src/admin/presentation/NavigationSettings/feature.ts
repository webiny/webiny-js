import { createFeature } from "@webiny/feature/admin";
import { NavigationSettingsPresenter as Abstraction } from "./abstractions.js";
import { NavigationSettingsPresenter } from "./NavigationSettingsPresenter.js";
import { DescribeNodeTypeRepository } from "~/admin/features/DescribeNodeType/DescribeNodeTypeRepository.js";
import { ListSettingPlaceholdersRepository } from "~/admin/features/ListSettingPlaceholders/ListSettingPlaceholdersRepository.js";

/*
 * Transient: every `useFeature` resolve is a new screen. The repositories are singletons of the
 * screen's child container, so their caches last one visit; the placeholders repository serves the
 * URL template inputs inside the screen.
 */
export const NavigationSettingsPresenterFeature = createFeature({
    name: "NavigationMenus/NavigationSettingsPresenter",
    register(container) {
        container.register(NavigationSettingsPresenter);
        container.register(DescribeNodeTypeRepository).inSingletonScope();
        container.register(ListSettingPlaceholdersRepository).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
