import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { ListAiModelsUseCase } from "~/admin/config/useCases/listAiModels/abstractions.js";
import type { AiModel } from "~/admin/editor/domain/types.js";

export interface FakeListAiModelsUseCase extends ListAiModelsUseCase.Interface {
    execute: Mock<ListAiModelsUseCase.Interface["execute"]>;
}

// No AI model; tests override the answer.
export const createFakeListAiModelsUseCase = (): FakeListAiModelsUseCase => {
    const none: AiModel[] = [];
    return { execute: vi.fn().mockResolvedValue(Result.ok(none)) };
};
