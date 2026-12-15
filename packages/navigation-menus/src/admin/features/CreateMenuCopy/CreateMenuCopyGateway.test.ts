import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CreateMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";
import { CreateMenuCopyGateway } from "./CreateMenuCopyGateway.js";
import type { MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import type { CreateMenuCopyInput } from "./abstractions/index.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(CreateMenuCopyGateway);
    return container.resolve(GatewayAbstraction);
};

const input: CreateMenuCopyInput = { menuId: "menu-1", language: "de", syncMode: "draft" };

const writeResult: MenuWriteResult = {
    menu: {
        id: "copy-1#0001",
        menuId: "copy-1",
        version: 1,
        status: "draft",
        locked: false,
        title: "Main de",
        language: "de",
        tree: [],
        settings: { baseUrl: "x" },
        savedOn: "2026-01-02T00:00:00.000Z",
        savedBy: null
    },
    token: {
        systemStamp: "stamp-1",
        savedOn: "2026-01-02T00:00:00.000Z",
        latestRevisionId: "copy-1#0001",
        publishedRevisionId: null
    },
    warnings: [],
    syncModeChanged: null
};

const { warnings: _warnings, ...apiData } = writeResult;

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute(input);
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("CreateMenuCopyGateway", () => {
    it("sends createMenuCopy with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { createMenuCopy: { data: apiData, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute(input)).resolves.toEqual(writeResult);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("createMenuCopy(input: $input)");
        expect(params.variables).toEqual({ input });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                createMenuCopy: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/LanguageTaken",
                        message: "Refused.",
                        data: { language: "de", menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/LanguageTaken");
        expect(error.data).toEqual({ language: "de", menuId: "menu-1" });
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
