// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { GatewayError } from "@webiny/app/errors/index.js";
import { Container } from "@webiny/di";
import { WorkflowEditorGateway } from "~/admin/editor/gateway/abstractions.js";
import { WorkflowEditorRepository } from "~/admin/editor/repository/WorkflowEditorRepository.js";
import { createFakeEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import type { FakeWorkflowEditorGateway } from "~/admin/editor/testing/fakeWorkflowEditorGateway.js";
import { ListAppFoldersUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListAppFoldersUseCase } from "./ListAppFoldersUseCase.js";

const params: UseCaseAbstraction.Params = { app: "cms", modelId: "article" };

const createUseCase = (gateway: FakeWorkflowEditorGateway): UseCaseAbstraction.Interface => {
    const container = new Container();
    container.registerInstance(WorkflowEditorGateway, gateway);
    container.register(WorkflowEditorRepository).inSingletonScope();
    container.register(ListAppFoldersUseCase);
    return container.resolve(UseCaseAbstraction);
};

describe("ListAppFoldersUseCase", () => {
    it("passes the params untouched and answers the folders", async () => {
        const gateway = createFakeEditorGateway();
        gateway.listFolders.mockResolvedValue([{ id: "f1", path: "/News" }]);
        const useCase = createUseCase(gateway);

        const folders = (await useCase.execute(params)).value;

        expect(gateway.listFolders.mock.calls[0][0]).toBe(params);
        expect(folders).toEqual([{ id: "f1", path: "/News" }]);
    });

    it("wraps a gateway failure in a DomainError", async () => {
        const gateway = createFakeEditorGateway();
        const failure = new GatewayError({ message: "Network down." });
        gateway.listFolders.mockRejectedValue(failure);
        const useCase = createUseCase(gateway);

        const error = (await useCase.execute(params)).error;

        expect(error).toBeInstanceOf(DomainError);
        expect((error as DomainError).reason).toBe(failure);
    });
});
