import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import type { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";

/**
 * A `LoadMenuEditorUseCase` that answers from the `GetMenu`, `GetMenuCopies` and
 * `GetMenuBuildStatus` use cases registered in the container, as the API answers the combined
 * document: the menu's error first, then the copies', then the build status'. Editor tests keep
 * their per-field fakes and call counts.
 */
export const createLoadMenuEditorFake = (container: Container): LoadMenuEditorUseCase.Interface => {
    return {
        async execute(menuId, revision) {
            const [menu, copies, buildStatus] = await Promise.all([
                container.resolve(GetMenuUseCase).execute(menuId, revision),
                container.resolve(GetMenuCopiesUseCase).execute(menuId),
                container.resolve(GetMenuBuildStatusUseCase).execute(menuId)
            ]);
            if (menu.isFail()) {
                return Result.fail(menu.error);
            }
            if (copies.isFail()) {
                return Result.fail(copies.error);
            }
            if (buildStatus.isFail()) {
                return Result.fail(buildStatus.error);
            }
            return Result.ok({
                menu: menu.value,
                copies: copies.value.copies,
                copyRoot: copies.value.root,
                buildStatus: buildStatus.value
            });
        }
    };
};
