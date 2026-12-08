import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GatewayError } from "@webiny/app/errors/index.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { ListFolderPermissionsTargetsFeature } from "./feature.js";
import { ListFolderPermissionsTargetsUseCase } from "./abstractions.js";

const target = { id: "admin", type: "admin", target: "admin:admin", name: "Admin", meta: {} };

function setup() {
    const client = { execute: vi.fn() };
    const container = new Container();
    container.registerInstance(MainGraphQLClient, client as any);
    ListFolderPermissionsTargetsFeature.register(container);
    const useCase = container.resolve(ListFolderPermissionsTargetsUseCase);
    return { client, useCase };
}

const envelope = (data: unknown, error: unknown = null) => ({
    aco: { listFolderLevelPermissionsTargets: { data, error } }
});

describe("ListFolderPermissionsTargetsUseCase", () => {
    it("returns the targets", async () => {
        const { client, useCase } = setup();
        client.execute.mockResolvedValue(envelope([target]));

        const result = await useCase.execute();

        expect(result.isOk()).toBe(true);
        expect(result.value).toEqual([target]);
    });

    it("fails with the API's error code and message", async () => {
        const { client, useCase } = setup();
        client.execute.mockResolvedValue(
            envelope(null, { code: "SECURITY_NOT_AUTHORIZED", message: "Not authorized!" })
        );

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error).toBeInstanceOf(DomainError);
        expect((result.error as DomainError).reason).toBeInstanceOf(GatewayError);
        expect(result.error.is("SECURITY_NOT_AUTHORIZED")).toBe(true);
        expect(result.error.message).toBe("Not authorized!");
    });

    it("fails with Core/Error/Unknown when the client throws", async () => {
        const { client, useCase } = setup();
        client.execute.mockRejectedValue(new Error("Network error: offline"));

        const result = await useCase.execute();

        expect(result.isFail()).toBe(true);
        expect(result.error.code).toBe("Core/Error/Unknown");
        expect(result.error.message).toBe("Network error: offline");
    });
});
