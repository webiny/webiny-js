import type { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { GetMenuUseCase } from "~/admin/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusUseCase } from "~/admin/features/GetMenuBuildStatus/abstractions/index.js";
import { GetMenuCopiesUseCase } from "~/admin/features/GetMenuCopies/abstractions/index.js";
import type { LoadMenuEditorUseCase } from "~/admin/features/LoadMenuEditor/abstractions/index.js";

/*
 * Errors come back as in the API's combined document: the menu's first, then the copies', then the
 * build status'.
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
