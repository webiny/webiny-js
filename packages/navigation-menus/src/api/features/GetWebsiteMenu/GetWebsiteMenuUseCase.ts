import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetWebsiteMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import {
    NavigationMenuNotAuthorizedError,
    NavigationMenuNotFoundError
} from "~/api/domain/errors.js";
import type { ResolvedNavigationMenu, ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";

class GetWebsiteMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly identityContext: IdentityContext.Interface,
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly builds: MenuBuildRepository.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        if (this.identityContext.getIdentity().isAnonymous()) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }
        if (!(await this.permissions.canRead("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const buildResult = await this.builds.get({
            slug: input.slug,
            language: input.language
        });
        if (buildResult.isFail()) {
            return Result.fail(buildResult.error);
        }
        const build = buildResult.value;
        if (!build) {
            return Result.fail(new NavigationMenuNotFoundError(input.slug));
        }

        const fieldIds = this.nodeFields.list().map(field => field.fieldId);
        const mapNode = (node: ResolvedNavigationNode): ResolvedNavigationNode => {
            const extensions: Record<string, unknown> = {};
            for (const fieldId of fieldIds) {
                extensions[fieldId] = Object.hasOwn(node.extensions, fieldId)
                    ? node.extensions[fieldId]
                    : null;
            }
            return { ...node, extensions, children: node.children.map(mapNode) };
        };

        const menu: ResolvedNavigationMenu = {
            slug: build.slug,
            nodes: build.resolvedTree.map(mapNode)
        };
        if (build.language) {
            menu.language = build.language;
        }
        return Result.ok(menu);
    }
}

export const GetWebsiteMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetWebsiteMenuUseCaseImpl,
    dependencies: [
        IdentityContext,
        NavigationMenuPermissions,
        MenuBuildRepository,
        NodeFieldRegistry
    ]
});
