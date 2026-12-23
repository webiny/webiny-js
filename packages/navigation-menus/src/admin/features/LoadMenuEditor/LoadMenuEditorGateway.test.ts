import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { LoadMenuEditorGateway as GatewayAbstraction } from "./abstractions/index.js";
import { LoadMenuEditorGateway } from "./LoadMenuEditorGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createGateway = (execute: IFakeClient["execute"]): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, { execute });
    container.register(LoadMenuEditorGateway);
    return container.resolve(GatewayAbstraction);
};

const details = {
    menu: { id: "menu-1#0001", menuId: "menu-1" },
    publishedRevisionId: null
} as unknown as MenuDetails;

const copies: MenuCopiesData = {
    rootMenuId: "menu-1",
    root: {
        menuId: "menu-1",
        title: "Main",
        language: "en",
        status: "published",
        changesPending: false
    },
    copies: [
        {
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
        }
    ]
};

const buildStatus: MenuBuildStatus = {
    building: false,
    outdated: false,
    stopReason: null,
    slugConflict: false,
    languages: [],
    nodeIssues: {},
    targetTitles: {}
};

const ok = <T>(data: T) => ({ data, error: null });

const failed = (code: string) => ({
    data: null,
    error: { code, message: `${code} failed.`, data: { field: code } }
});

const respond = (fields: Record<string, unknown>) => {
    return vi.fn().mockResolvedValue({
        navigationMenus: {
            getMenu: ok(details),
            getMenuCopies: ok(copies),
            getMenuBuildStatus: ok(buildStatus),
            ...fields
        }
    });
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("menu-1", "latest");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("LoadMenuEditorGateway", () => {
    it("reads the menu, its copies and its build status in one request", async () => {
        const execute = respond({});
        const gateway = createGateway(execute);

        await expect(gateway.execute("menu-1", "latest")).resolves.toEqual({
            menu: details,
            copies,
            buildStatus
        });

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenu(menuId: $menuId, revision: $revision)");
        expect(params.query).toContain("getMenuCopies(menuId: $menuId)");
        expect(params.query).toContain("getMenuBuildStatus(menuId: $menuId)");
        expect(params.variables).toEqual({ menuId: "menu-1", revision: "latest" });
    });

    it("selects each field as its own gateway does", async () => {
        const execute = respond({});
        const gateway = createGateway(execute);

        await gateway.execute("menu-1", "latest");

        const query = execute.mock.calls[0][0].query as string;
        expect(query).toContain("savedBy {");
        expect(query).toContain("systemStamp");
        expect(query).toContain("slugLocked");
        expect(query).toContain("copies {");
        expect(query).toContain("nodeIssues");
    });

    it("passes empty fields through as null", async () => {
        const gateway = createGateway(respond({ getMenu: ok(null) }));

        await expect(gateway.execute("menu-1", "latest")).resolves.toEqual({
            menu: null,
            copies,
            buildStatus
        });
    });

    it.each([
        ["getMenu", "NavigationMenus/Menu/NotFound"],
        ["getMenuCopies", "NavigationMenus/Menu/NotAuthorized"],
        ["getMenuBuildStatus", "NavigationMenus/Menu/PersistenceError"]
    ])("throws the %s error with its code and data", async (field, code) => {
        const gateway = createGateway(respond({ [field]: failed(code) }));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(code);
        expect(error.message).toBe(`${code} failed.`);
        expect(error.data).toEqual({ field: code });
    });

    it("throws the menu's error first", async () => {
        const gateway = createGateway(
            respond({
                getMenu: failed("NavigationMenus/Menu/NotFound"),
                getMenuCopies: failed("NavigationMenus/Menu/NotAuthorized"),
                getMenuBuildStatus: failed("NavigationMenus/Menu/PersistenceError")
            })
        );

        const error = await catchError(gateway);

        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
    });

    it("throws the copies' error before the build status'", async () => {
        const gateway = createGateway(
            respond({
                getMenuCopies: failed("NavigationMenus/Menu/NotAuthorized"),
                getMenuBuildStatus: failed("NavigationMenus/Menu/PersistenceError")
            })
        );

        const error = await catchError(gateway);

        expect(error.code).toBe("NavigationMenus/Menu/NotAuthorized");
    });

    it("throws the default code when the request fails", async () => {
        const gateway = createGateway(vi.fn().mockRejectedValue(new Error("Network down")));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
