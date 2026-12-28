import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { DomainError } from "@webiny/feature/admin";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LoadMenuEditorFeature } from "./feature.js";

const DETAILS = { menu: { id: "menu-1#0001", menuId: "menu-1" }, publishedRevisionId: null };
const ROOT = { menuId: "menu-1", title: "Main", language: "en-US", status: "published" };

const COPY = {
    menuId: "menu-2",
    title: "Haupt",
    language: "de",
    status: "draft",
    syncMode: "manual",
    sourceHasChanges: false,
    syncPending: false,
    syncRecommended: false,
    publishPending: false,
    changesPending: false,
    flags: { nodes: 0, translated: 0, needsTranslation: 0, missingTranslation: 0 },
    syncError: null
};
const BUILD = {
    building: false,
    outdated: false,
    slugConflict: false,
    languages: [],
    nodeIssues: {},
    targetTitles: {}
};

const withFields = (fields: Record<string, unknown>): Container => {
    return withResponse(() => ({
        navigationMenus: {
            getMenu: { data: DETAILS, error: null },
            getMenuCopies: {
                data: { rootMenuId: "menu-1", root: ROOT, copies: [COPY] },
                error: null
            },
            getMenuBuildStatus: { data: BUILD, error: null },
            ...fields
        }
    }));
};

const withResponse = (respond: () => unknown): Container => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute: async () => respond()
    } as unknown as MainGraphQLClient.Interface);
    LoadMenuEditorFeature.register(container);
    return container;
};

const execute = (container: Container) => {
    return LoadMenuEditorFeature.resolve(container).useCase.execute("menu-1", "latest");
};

describe("LoadMenuEditorUseCase", () => {
    it("returns the menu, the copies and the build status as an ok Result", async () => {
        const result = await execute(withFields({}));

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual({
            menu: DETAILS,
            copies: [COPY],
            copyRoot: ROOT,
            buildStatus: BUILD
        });
    });

    it("fails with the API's code and keeps its data", async () => {
        const data = { originalMessage: "Table is gone." };
        const container = withFields({
            getMenuCopies: {
                data: null,
                error: {
                    code: "NavigationMenus/Menu/PersistenceError",
                    message: "The API refused.",
                    data
                }
            }
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        const error = result.error;
        expect(error).toBeInstanceOf(DomainError);
        const reason = error instanceof DomainError ? error.reason : undefined;
        expect(reason).toBeInstanceOf(GatewayError);
        expect(error.message).toBe("The API refused.");
        expect(error.is("NavigationMenus/Menu/PersistenceError")).toBe(true);
        expect(error.data).toEqual(data);
    });

    it("fails with the default code when the request throws", async () => {
        const container = withResponse(() => {
            throw new Error("Network down");
        });

        const result = await execute(container);

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe(DomainError.DEFAULT_CODE);
        expect(result.error.message).toBe("Network down");
    });

    it.each(["getMenu", "getMenuCopies", "getMenuBuildStatus"])(
        "fails with NavigationMenus/Menu/NotFound when %s has no data",
        async field => {
            const result = await execute(withFields({ [field]: { data: null, error: null } }));

            expect(result.isFail()).toBe(true);
            expect(result.error.is("NavigationMenus/Menu/NotFound")).toBe(true);
        }
    );
});
