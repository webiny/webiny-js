// @vitest-environment jsdom
import { DomainError } from "@webiny/feature/admin";
import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { Container } from "@webiny/di";
import { CompositionProvider } from "@webiny/app";
import { DiContainerProvider } from "@webiny/app";
import { useContainer } from "@webiny/app";
import { BaseError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { AdminUiProvider } from "@webiny/admin-ui";
import { AdminConfigPlugin } from "@webiny/app-admin/config/AdminConfig.js";
import { AdminWithConfig } from "@webiny/app-admin/config/AdminConfig.js";
import { DialogsProvider } from "@webiny/app-admin/components/Dialogs/DialogsContext.js";
import { ConfirmationBridge } from "@webiny/app-admin/features/confirmation/index.js";
import { ConfirmationFeature } from "@webiny/app-admin/features/confirmation/feature.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { Notifications } from "@webiny/app-admin/features/notifications/abstractions.js";
import { createFakeNotifications } from "~/admin/review/testing/createFakeNotifications.js";
import { AdminConfig } from "@webiny/app-admin";
import { useNamedConfirmationDialog } from "@webiny/app-admin";
import { ActiveReviewBlockCollector } from "./ActiveReviewBlockCollector/abstractions.js";
import { ActiveReviewGuard } from "./ActiveReviewGuard/abstractions.js";
import { ActiveReviewWarningPresenter } from "./ActiveReviewWarningPresenter/abstractions.js";
import { ActiveReviewTrashFeature } from "./feature.js";
import { createTrashUseCaseFakes } from "~/admin/review/testing/createTrashUseCaseFakes.js";
import { registerTrashUseCaseFakes } from "~/admin/review/testing/registerTrashUseCaseFakes.js";
import { ActiveReviewWarningConfig } from "./components/ActiveReviewWarningConfig.js";
import { WorkflowsAdminApp } from "~/admin/app.js";
import { createBlockingReview } from "~/admin/review/testing/reviewFixtures.js";
import type { ReviewActiveOnTrashErrorData } from "~/shared/review/errors.js";

// The error `runResult` fails with when the warning is dismissed or a bulk run collected the refusal.
class CancelledError extends BaseError {
    override readonly code = "Test/Cancelled" as const;

    public constructor() {
        super({ message: "Cancelled." });
    }
}

const cancelled = () => new CancelledError();

const flags = vi.hoisted(() => ({ enabled: true }));

vi.mock("@webiny/app-admin", async importOriginal => {
    const actual = await importOriginal<typeof import("@webiny/app-admin")>();
    return {
        ...actual,
        useFeatureFlags: () => ({ isEnabled: () => flags.enabled })
    };
});

class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
}
vi.stubGlobal("ResizeObserver", ResizeObserverStub);

function findElements(
    node: React.ReactNode,
    predicate: (element: React.ReactElement) => boolean
): React.ReactElement[] {
    const found: React.ReactElement[] = [];
    React.Children.forEach(node, child => {
        if (!React.isValidElement(child)) {
            return;
        }
        if (predicate(child)) {
            found.push(child);
        }
        const props = child.props as { children?: React.ReactNode };
        found.push(...findElements(props.children, predicate));
    });
    return found;
}

describe("ActiveReviewTrashFeature", () => {
    it("registers the collector and the guard as singletons and the presenter as transient", () => {
        const container = new Container();
        container.registerInstance(Confirmation, {
            confirm: vi.fn()
        } as unknown as Confirmation.Interface);
        container.registerInstance(Notifications, createFakeNotifications());
        const fakes = createTrashUseCaseFakes();
        registerTrashUseCaseFakes(container, fakes);
        ActiveReviewTrashFeature.register(container);

        expect(container.resolve(ActiveReviewGuard)).toBe(container.resolve(ActiveReviewGuard));
        expect(container.resolve(ActiveReviewBlockCollector)).toBe(
            container.resolve(ActiveReviewBlockCollector)
        );
        expect(container.resolve(ActiveReviewWarningPresenter)).not.toBe(
            container.resolve(ActiveReviewWarningPresenter)
        );
    });

    it("the guard and the collector the container hands out share one collector", async () => {
        const confirm = vi.fn();
        const container = new Container();
        container.registerInstance(Confirmation, {
            confirm
        } as unknown as Confirmation.Interface);
        container.registerInstance(Notifications, createFakeNotifications());
        const fakes = createTrashUseCaseFakes();
        registerTrashUseCaseFakes(container, fakes);
        ActiveReviewTrashFeature.register(container);
        const guard = container.resolve(ActiveReviewGuard);
        const collector = container.resolve(ActiveReviewBlockCollector);
        const runId = collector.begin(["entry-1"]);
        const data: ReviewActiveOnTrashErrorData = {
            model: "cms.article",
            action: "trash",
            reviews: [createBlockingReview()]
        };
        const refusal = new DomainError({
            message: "Refused.",
            code: "Workflows/Review/ActiveReviewOnTrash",
            data
        });

        const result = await guard.runResult({
            action: async (): Promise<Result<string, DomainError>> => Result.fail(refusal),
            revisionId: null,
            cancelled
        });

        expect(result.isFail()).toBe(true);

        collector.end(runId);
        expect(collector.drain(runId)).toHaveLength(1);
        expect(confirm).not.toHaveBeenCalled();
    });
});

describe("WorkflowsAdminApp (composition root)", () => {
    beforeEach(() => {
        flags.enabled = true;
    });

    it("registers the feature and the dialog when the flag is on", () => {
        const tree = WorkflowsAdminApp();

        const features = findElements(tree, element => {
            const props = element.props as { feature?: unknown };
            return props.feature === ActiveReviewTrashFeature;
        });
        const dialogs = findElements(tree, element => element.type === ActiveReviewWarningConfig);
        expect(features).toHaveLength(1);
        expect(dialogs).toHaveLength(1);
    });

    it("registers nothing when the flag is off", () => {
        flags.enabled = false;

        expect(WorkflowsAdminApp()).toBeNull();
    });
});

/**
 * A71: a second named dialog opened while the first dialog's `execute` is still running replaces
 * the first one in the real host. verify: if rendering the real `DialogsProvider` needs another
 * provider than the ones below, add it here and name it in the commit; the assertions are the point.
 */
describe("A71: the named-dialog host", () => {
    const FIRST_DIALOG = "test-first-dialog";

    const FirstDialog = () => {
        const { onConfirm, onCancel, closeDialog } = useNamedConfirmationDialog();

        return (
            <div>
                <span>First dialog</span>
                <button
                    onClick={async () => {
                        await onConfirm();
                        closeDialog();
                    }}
                >
                    First confirm
                </button>
                <button
                    onClick={() => {
                        onCancel();
                        closeDialog();
                    }}
                >
                    First cancel
                </button>
            </div>
        );
    };

    interface RunnerProps {
        run: (container: Container) => Promise<void>;
    }

    const Runner = ({ run }: RunnerProps) => {
        const container = useContainer();
        return <button onClick={() => run(container)}>Trash</button>;
    };

    function createRefusal() {
        const data: ReviewActiveOnTrashErrorData = {
            model: "cms.article",
            action: "trash",
            reviews: [createBlockingReview()]
        };
        return new DomainError({
            message: "Refused.",
            code: "Workflows/Review/ActiveReviewOnTrash",
            data
        });
    }

    function renderHost() {
        const container = new Container();
        ConfirmationFeature.register(container);
        container.registerInstance(Notifications, createFakeNotifications());
        const useCases = createTrashUseCaseFakes();
        registerTrashUseCaseFakes(container, useCases);
        ActiveReviewTrashFeature.register(container);
        const results: unknown[] = [];
        let blocked = true;
        const action = vi.fn(async (): Promise<Result<string, DomainError>> => {
            if (blocked) {
                return Result.fail(createRefusal());
            }
            return Result.ok("trashed");
        });
        useCases.cancelReviewsForDelete.execute.mockImplementation(async () => {
            blocked = false;
            return Result.ok([]);
        });

        const run = async (resolver: Container) => {
            const confirmation = resolver.resolve(Confirmation);
            const guard = resolver.resolve(ActiveReviewGuard);
            const result = await confirmation.confirm(FIRST_DIALOG, {}, () =>
                guard.runResult({ action, revisionId: null, cancelled })
            );
            // The warning's outcome: the value, or `false` when it failed (dismissed).
            if (result instanceof Result) {
                results.push(result.isOk() ? result.value : false);
                return;
            }
            results.push(result);
        };

        render(
            <AdminUiProvider>
                <DiContainerProvider container={container}>
                    <CompositionProvider>
                        <AdminWithConfig>
                            <AdminConfig>
                                <AdminConfig.Dialog name={FIRST_DIALOG} element={<FirstDialog />} />
                            </AdminConfig>
                            <ActiveReviewWarningConfig />
                            {AdminConfigPlugin}
                            <DialogsProvider>
                                <ConfirmationBridge />
                                <Runner run={run} />
                            </DialogsProvider>
                        </AdminWithConfig>
                    </CompositionProvider>
                </DiContainerProvider>
            </AdminUiProvider>
        );

        return { useCases, action, results };
    }

    afterEach(() => {
        cleanup();
    });

    it("replaces the first dialog with the warning, then resolves the original confirmation after the repeat", async () => {
        const { useCases, action, results } = renderHost();

        fireEvent.click(screen.getByRole("button", { name: "Trash" }));
        fireEvent.click(await screen.findByRole("button", { name: "First confirm" }));

        expect(await screen.findByText("Review in progress")).toBeTruthy();
        expect(screen.queryByText("First dialog")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

        await waitFor(() => expect(results).toEqual(["trashed"]));
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledTimes(1);
        expect(action).toHaveBeenCalledTimes(2);
        await waitFor(() => expect(screen.queryByText("Review in progress")).toBeNull());
    });

    it("shows a failed cancel in the open warning, and a retried Confirm then finishes (D1)", async () => {
        const { useCases, action, results } = renderHost();
        useCases.cancelReviewsForDelete.execute.mockResolvedValueOnce(
            Result.fail(new DomainError({ message: "Network." }))
        );

        fireEvent.click(screen.getByRole("button", { name: "Trash" }));
        fireEvent.click(await screen.findByRole("button", { name: "First confirm" }));
        await screen.findByText("Review in progress");

        fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

        expect(
            await screen.findByText(
                "The server did not respond, so nothing was changed. Try again."
            )
        ).toBeTruthy();
        expect(screen.getByText("Review in progress")).toBeTruthy();
        expect(results).toEqual([]);
        expect(action).toHaveBeenCalledTimes(1);

        fireEvent.click(screen.getByRole("button", { name: "Confirm" }));

        await waitFor(() => expect(results).toEqual(["trashed"]));
        expect(useCases.cancelReviewsForDelete.execute).toHaveBeenCalledTimes(2);
        expect(action).toHaveBeenCalledTimes(2);
        await waitFor(() => expect(screen.queryByText("Review in progress")).toBeNull());
    });

    it("resolves the original confirmation with false when the warning is dismissed", async () => {
        const { useCases, action, results } = renderHost();

        fireEvent.click(screen.getByRole("button", { name: "Trash" }));
        fireEvent.click(await screen.findByRole("button", { name: "First confirm" }));
        await screen.findByText("Review in progress");

        fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

        await waitFor(() => expect(results).toEqual([false]));
        expect(useCases.cancelReviewsForDelete.execute).not.toHaveBeenCalled();
        expect(action).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(screen.queryByText("Review in progress")).toBeNull());
    });
});
