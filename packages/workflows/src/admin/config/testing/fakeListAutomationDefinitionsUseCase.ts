import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { ListAutomationDefinitionsUseCase } from "~/admin/config/useCases/listAutomationDefinitions/abstractions.js";
import type { AutomationDefinition } from "~/admin/editor/domain/types.js";

export interface FakeListAutomationDefinitionsUseCase
    extends ListAutomationDefinitionsUseCase.Interface {
    execute: Mock<ListAutomationDefinitionsUseCase.Interface["execute"]>;
}

// No automation; tests override the answer.
export const createFakeListAutomationDefinitionsUseCase =
    (): FakeListAutomationDefinitionsUseCase => {
        const none: AutomationDefinition[] = [];
        return { execute: vi.fn().mockResolvedValue(Result.ok(none)) };
    };
