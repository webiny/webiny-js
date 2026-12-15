import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { GetEntriesByIdsGateway as GatewayAbstraction } from "./abstractions/index.js";
import { GetEntriesByIdsGateway } from "./GetEntriesByIdsGateway.js";

interface IFakeClient extends CmsGraphQLClient.Interface {
    execute: ReturnType<typeof vi.fn> & CmsGraphQLClient.Interface["execute"];
}

const createGateway = (execute: ReturnType<typeof vi.fn>): GatewayAbstraction.Interface => {
    const container = new Container();
    const client = { execute } as IFakeClient;
    container.registerInstance(CmsGraphQLClient, client);
    container.register(GetEntriesByIdsGateway);
    return container.resolve(GatewayAbstraction);
};

const respond = (data: unknown, error: unknown = null) => ({
    getLatestContentEntries: { data, error }
});

const catchError = async (gateway: GatewayAbstraction.Interface): Promise<unknown> => {
    try {
        await gateway.execute("article", ["abc"]);
    } catch (e) {
        return e;
    }
    return undefined;
};

describe("GetEntriesByIdsGateway", () => {
    it("reads the latest revisions in one call, the entry id from entryId", async () => {
        const execute = vi.fn().mockResolvedValue(
            respond([
                {
                    id: "abc#0002",
                    entryId: "abc",
                    title: "About draft",
                    published: { id: "abc#0001", entryId: "abc", title: "About" }
                },
                { id: "xyz#0001", entryId: "xyz", title: "Contact", published: null }
            ])
        );
        const gateway = createGateway(execute);

        await expect(gateway.execute("article", ["abc", "xyz"])).resolves.toEqual([
            { entryId: "abc", title: "About draft", published: true, publishedTitle: "About" },
            { entryId: "xyz", title: "Contact", published: false, publishedTitle: null }
        ]);

        expect(execute).toHaveBeenCalledTimes(1);
        const params = execute.mock.calls[0][0];
        expect(params.query).toContain("getLatestContentEntries(entries: $entries)");
        expect(params.query).toMatch(/published\s*\{\s*entryId\s*title\s*\}/);
        expect(params.variables).toEqual({
            entries: [
                { modelId: "article", id: "abc" },
                { modelId: "article", id: "xyz" }
            ]
        });
    });

    it("leaves out an entry the API does not return", async () => {
        const execute = vi.fn().mockResolvedValue(respond([]));

        await expect(createGateway(execute).execute("article", ["gone"])).resolves.toEqual([]);
    });

    it("makes no call without ids", async () => {
        const execute = vi.fn();

        await expect(createGateway(execute).execute("article", [])).resolves.toEqual([]);
        expect(execute).not.toHaveBeenCalled();
    });

    it("keeps the API error code", async () => {
        const execute = vi
            .fn()
            .mockResolvedValue(
                respond(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
            );

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe("SECURITY_NOT_AUTHORIZED");
        expect(error.message).toBe("Not authorized!");
    });

    it("throws when the API answers without entries", async () => {
        const execute = vi.fn().mockResolvedValue(respond(null));

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
    });

    it("throws the default code when the request fails", async () => {
        const execute = vi.fn().mockRejectedValue(new Error("Network down"));

        const caught = await catchError(createGateway(execute));
        const error = caught as GatewayError;

        expect(error).toBeInstanceOf(GatewayError);
        expect(error.code).toBe(GatewayError.DEFAULT_CODE);
        expect(error.message).toBe("Network down");
    });
});
