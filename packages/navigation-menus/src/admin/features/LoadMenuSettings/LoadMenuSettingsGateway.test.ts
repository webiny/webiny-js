import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LoadMenuSettingsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { LoadMenuSettingsGateway } from "./LoadMenuSettingsGateway.js";

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, {
        execute
    } as unknown as MainGraphQLClient.Interface);
    container.register(LoadMenuSettingsGateway);
    return container.resolve(GatewayAbstraction);
};

const fields = [{ key: "baseUrl", label: "Base URL", group: "URLs", description: null }];

const respond = (levels: unknown[]) => ({
    navigationMenus: {
        getMenuEffectiveSettings: { data: { values: [], levels }, error: null },
        listSettingsFields: { data: fields, error: null }
    }
});

describe("LoadMenuSettingsGateway", () => {
    it("sends both fields in one request with the menu id", async () => {
        const execute = vi.fn().mockResolvedValue(respond([]));

        await createGateway(execute).execute("menu-1");

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getMenuEffectiveSettings");
        expect(params.query).toContain("listSettingsFields");
        expect(params.variables).toEqual({ menuId: "menu-1" });
    });

    it("returns the language and global levels only", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                { level: "menu", values: { a: 1 } },
                { level: "language", values: { b: 2 } },
                { level: "global", values: { c: 3 } }
            ])
        );

        await expect(createGateway(execute).execute("menu-1")).resolves.toEqual({
            levels: [
                { level: "language", values: { b: 2 } },
                { level: "global", values: { c: 3 } }
            ],
            fields
        });
    });

    it("returns no language level when the API omits it", async () => {
        const execute = vi.fn().mockResolvedValue(respond([{ level: "global", values: { c: 3 } }]));

        const context = await createGateway(execute).execute("menu-1");

        expect(context.levels).toEqual([{ level: "global", values: { c: 3 } }]);
    });

    it("fails with the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                getMenuEffectiveSettings: {
                    data: null,
                    error: { code: "NavigationMenus/Menu/NotFound", message: "No.", data: { a: 1 } }
                },
                listSettingsFields: { data: fields, error: null }
            }
        });

        const error = await createGateway(execute)
            .execute("menu-1")
            .catch((e: unknown) => e);

        expect(error).toBeInstanceOf(GatewayError);
        if (!(error instanceof GatewayError)) {
            throw error;
        }
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
        expect(error.data).toEqual({ a: 1 });
    });
});
