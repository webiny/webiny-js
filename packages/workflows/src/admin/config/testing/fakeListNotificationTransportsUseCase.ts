import { vi } from "vitest";
import { Result } from "@webiny/feature/admin";
import type { Mock } from "vitest";
import type { ListNotificationTransportsUseCase } from "~/admin/config/useCases/listNotificationTransports/abstractions.js";
import type { NotificationTransport } from "~/admin/editor/domain/types.js";
import { createNotificationTransport } from "~/admin/editor/testing/editorFixtures.js";

export interface FakeListNotificationTransportsUseCase
    extends ListNotificationTransportsUseCase.Interface {
    execute: Mock<ListNotificationTransportsUseCase.Interface["execute"]>;
}

// The e-mail transport; tests override the answer.
export const createFakeListNotificationTransportsUseCase =
    (): FakeListNotificationTransportsUseCase => {
        const email = createNotificationTransport();
        const transports: NotificationTransport[] = [email];
        return { execute: vi.fn().mockResolvedValue(Result.ok(transports)) };
    };
