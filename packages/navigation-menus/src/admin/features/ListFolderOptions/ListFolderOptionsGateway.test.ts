import { describe, expect, it, vi } from "vitest";
import { Container } from "@webiny/di";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { FolderDto } from "~/admin/domain/FolderDto.js";
import { ListFolderOptionsGateway as GatewayAbstraction } from "./abstractions.js";
import { ListFolderOptionsGateway } from "./ListFolderOptionsGateway.js";

interface IFakeClient extends MainGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & MainGraphQLClient.Interface["execute"];
}

const createFakeClient = (execute: ReturnType<typeof vi.fn>): IFakeClient => {
    return { execute } as IFakeClient;
};

const createGateway = (client: IFakeClient): GatewayAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client);
    container.register(ListFolderOptionsGateway);
    return container.resolve(GatewayAbstraction);
};

const folders: FolderDto[] = [{ id: "f1", title: "Products", parentId: null }];

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("wb:page");
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("ListFolderOptionsGateway", () => {
    it("sends listFolders with the exact variables and returns the folders", async () => {
        const execute = vi.fn().mockResolvedValue({
            aco: { listFolders: { data: folders, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        await expect(gateway.execute("wb:page")).resolves.toEqual(folders);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("listFolders(where: { type: $type }, limit: $limit)");
        expect(params.variables).toEqual({ type: "wb:page", limit: 10000 });
    });

    it("keeps the API error code and data", async () => {
        const execute = vi.fn().mockResolvedValue({
            aco: {
                listFolders: {
                    data: null,
                    error: {
                        code: "SECURITY_NOT_AUTHORIZED",
                        message: "Not authorized!",
                        data: { reason: "folders" }
                    }
                }
            }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
        expect(error.data).toEqual({ reason: "folders" });
    });

    it("throws when the API answers without folders", async () => {
        const execute = vi.fn().mockResolvedValue({
            aco: { listFolders: { data: null, error: null } }
        });
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));
        const gateway = createGateway(createFakeClient(execute));

        const error = (await catchError(gateway)) as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
