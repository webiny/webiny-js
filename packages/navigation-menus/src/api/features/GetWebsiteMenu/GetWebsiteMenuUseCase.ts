import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetWebsiteMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { MenuBuildRepository } from "~/api/features/MenuBuilds/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuNotFoundError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { FlatNodes } from "~/api/domain/FlatNodes.js";
import type { ResolvedNavigationMenu } from "~/api/domain/resolvedMenu.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";
import type { NodeFieldType } from "~/api/features/NodeFields/types.js";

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

        const fields = this.nodeFields.list();
        const mapNode = (node: ResolvedNavigationNode): ResolvedNavigationNode => {
            const extensions: Record<string, unknown> = {};
            for (const field of fields) {
                let value: unknown = null;
                if (Object.hasOwn(node.extensions, field.fieldId)) {
                    value = node.extensions[field.fieldId];
                }
                const fits = GetWebsiteMenuUseCaseImpl.fitsFieldType(field.type, value);
                extensions[field.fieldId] = fits ? value : null;
            }
            return { ...node, extensions, children: node.children.map(mapNode) };
        };

        let tree: ResolvedNavigationNode[];
        try {
            tree = FlatNodes.toTree<ResolvedNavigationNode>(build.resolvedNodes);
        } catch (error) {
            const failure = NavigationMenuPersistenceError.from(error);
            return Result.fail(failure);
        }

        const menu: ResolvedNavigationMenu = {
            slug: build.slug,
            nodes: tree.map(mapNode)
        };
        if (build.language) {
            menu.language = build.language;
        }
        return Result.ok(menu);
    }

    /** Whether a stored value fits the field's current type; a field's type can change after a build. */
    private static fitsFieldType(type: NodeFieldType, value: unknown): boolean {
        switch (type) {
            case "number":
                return typeof value === "number" && Number.isFinite(value);
            case "boolean":
                return typeof value === "boolean";
            default:
                return typeof value === "string";
        }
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
