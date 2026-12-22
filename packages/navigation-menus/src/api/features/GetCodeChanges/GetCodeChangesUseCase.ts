import { Result } from "@webiny/feature/api";
import { GetCodeChangesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { ListPublishedMenusRepository } from "~/api/features/ListPublishedMenus/abstractions.js";
import { BuildFingerprint } from "~/api/features/BuildFingerprint/abstractions.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { StoredMenuReader } from "~/api/domain/StoredMenuReader.js";
import { MAX_CODE_CHANGE_SCAN } from "~/api/domain/constants.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationMenuBuild } from "~/api/domain/NavigationMenuBuild.js";
import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";

/** A build and the published menu it was built from. */
interface ScannedBuild {
    build: NavigationMenuBuild;
    menu: NavigationMenu;
}

class GetCodeChangesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly listPublishedMenus: ListPublishedMenusRepository.Interface,
        private readonly fingerprint: BuildFingerprint.Interface
    ) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (!(await this.permissions.canRead("settings"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const pageResult = await this.builds.listPage(undefined, MAX_CODE_CHANGE_SCAN);
        if (pageResult.isFail()) {
            return Result.fail(pageResult.error);
        }
        const { items, cursor } = pageResult.value;
        const truncated = !!cursor;

        const builtMenuIds = items.map(build => build.menuId);
        const publishedResult = await this.listPublishedMenus.execute(builtMenuIds);
        if (publishedResult.isFail()) {
            return Result.fail(publishedResult.error);
        }
        const publishedMenusResult = StoredMenuReader.toMenus(publishedResult.value);
        if (publishedMenusResult.isFail()) {
            return Result.fail(publishedMenusResult.error);
        }
        const publishedByIdEntries = publishedMenusResult.value.map(
            (menu): [string, NavigationMenu] => [menu.menuId, menu]
        );
        const publishedById = new Map(publishedByIdEntries);

        // A build whose menu is not published (a leftover) is skipped.
        const scanned: ScannedBuild[] = [];
        for (const build of items) {
            const menu = publishedById.get(build.menuId);
            if (menu) {
                scanned.push({ build, menu });
            }
        }
        if (scanned.length === 0) {
            return Result.ok({ builtMenus: 0, outdatedMenus: 0, changes: [], truncated });
        }

        // A node type's fingerprint reads storage and throws on failure.
        let outdatedMenus = 0;
        const merged = new Map<FingerprintChange["part"], Set<string>>();
        try {
            const scannedMenus = scanned.map(item => item.menu);
            const current = await this.fingerprint.computeCurrent(scannedMenus);
            for (const { build, menu } of scanned) {
                const changes = this.fingerprint.diffStored(build.fingerprint, current, menu);
                if (changes.length === 0) {
                    continue;
                }
                outdatedMenus++;
                for (const change of changes) {
                    const names = merged.get(change.part) ?? new Set<string>();
                    for (const name of change.names) {
                        names.add(name);
                    }
                    merged.set(change.part, names);
                }
            }
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }

        // Sorted by part: the order does not depend on the order builds were listed in.
        const changes: FingerprintChange[] = [...merged.entries()]
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([part, names]) => ({
                part,
                names: [...names].sort()
            }));

        return Result.ok({ builtMenus: scanned.length, outdatedMenus, changes, truncated });
    }
}

export const GetCodeChangesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetCodeChangesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        MenuBuildRepository,
        ListPublishedMenusRepository,
        BuildFingerprint
    ]
});
