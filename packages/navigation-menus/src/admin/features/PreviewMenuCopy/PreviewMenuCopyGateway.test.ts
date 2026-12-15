import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { PreviewMenuCopyGateway as GatewayAbstraction } from "./abstractions/index.js";
import { PreviewMenuCopyGateway } from "./PreviewMenuCopyGateway.js";
import type { MenuCopyPreview } from "~/admin/domain/MenuCopyPreview.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: IFakeClient["execute"]): IFakeClient => {
    return { execute };
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(PreviewMenuCopyGateway);
    return container.resolve(GatewayAbstraction);
};

const preview: MenuCopyPreview = {
    nodes: 5,
    mapped: 3,
    missingTranslation: 1,
    needsTranslation: 1,
    languageTaken: false
};

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<GatewayError> => {
    try {
        await gateway.execute("menu-1", "de");
    } catch (e) {
        if (e instanceof GatewayError) {
            return e;
        }
        throw e;
    }
    throw new Error("Expected the gateway to throw.");
};

describe("PreviewMenuCopyGateway", () => {
    it("sends previewMenuCopy with the exact variables and returns the data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: { previewMenuCopy: { data: preview, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("menu-1", "de")).resolves.toEqual(preview);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("previewMenuCopy(menuId: $menuId, language: $language)");
        expect(params.variables).toEqual({ menuId: "menu-1", language: "de" });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            navigationMenus: {
                previewMenuCopy: {
                    data: null,
                    error: {
                        code: "NavigationMenus/Menu/NotFound",
                        message: "Refused.",
                        data: { menuId: "menu-1" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = await catchError(gateway);

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("NavigationMenus/Menu/NotFound");
        expect(error.data).toEqual({ menuId: "menu-1" });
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
