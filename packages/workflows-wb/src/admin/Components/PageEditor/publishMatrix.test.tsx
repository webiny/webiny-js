// @vitest-environment jsdom
import React from "react";
import { act } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { InternalPageEditorConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import { PageEditorConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";
import { Confirmation } from "@webiny/app-admin/features/confirmation/abstractions.js";
import { FORCE_PUBLISH_DIALOG } from "@webiny/workflows/admin/review/publishingOverrides/constants.js";
import { FORCE_PUBLISH_PAGE_ACTIVE_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { FORCE_PUBLISH_PAGE_NO_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { WbPageReview } from "~/admin/features/editorReview/abstractions.js";
import { WbEditorHarness } from "~/admin/testing/WbEditorHarness.js";
import { createFakeSession } from "~/admin/testing/createFakeSession.js";
import { createPageEditor } from "~/admin/testing/createPageEditor.js";
import type { FakeReviewKind } from "~/admin/testing/createFakeVm.js";
import { PageBasePublishDecorator } from "./PageBasePublishDecorator.js";
import { PageEditorLayout } from "./PageEditorLayout.js";
import { PageReviewPublishAction } from "./PageReviewPublishAction.js";

const force = vi.hoisted(() => {
    return {
        publishPage: vi.fn(async (_params: { id: string }) => {
            const { Result } = await import("@webiny/feature/admin");
            return Result.ok();
        }),
        goToRoute: vi.fn(),
        showSuccessToast: vi.fn(),
        showWarningToast: vi.fn(),
        order: [] as string[]
    };
});

vi.mock("@webiny/app-website-builder/features/pages/index.js", () => {
    return { usePublishPage: () => ({ publishPage: force.publishPage }) };
});

vi.mock("@webiny/app-admin", async importOriginal => {
    const original = await importOriginal<Record<string, unknown>>();
    return { ...original, useRouter: () => ({ goToRoute: force.goToRoute }) };
});

vi.mock("@webiny/admin-ui", async importOriginal => {
    const original = await importOriginal<Record<string, unknown>>();
    return {
        ...original,
        useToast: () => ({
            showSuccessToast: force.showSuccessToast,
            showWarningToast: force.showWarningToast
        })
    };
});

vi.mock("@webiny/icons/publish.svg", () => {
    return { ReactComponent: () => null };
});

vi.mock(
    "@webiny/app-website-builder/presentation/pages/PageEditor/TopBar/PublishButton.js",
    async () => {
        const React = await import("react");
        const PublishButton = () => {
            return React.createElement("button", { "data-testid": "enabled-publish" }, "Publish");
        };
        return { PublishButton };
    }
);

vi.mock(
    "@webiny/workflows/admin/review/presentation/targetReview/components/ReviewTooltip.js",
    async () => {
        const React = await import("react");
        interface StubProps {
            presenter: { vm: { publishDisabledReason: string | null } };
            children: (describedBy: string) => React.ReactNode;
        }
        const ReviewTooltip = (props: StubProps) => {
            const reason = props.presenter.vm.publishDisabledReason ?? "";
            return React.createElement(
                "span",
                { "data-testid": "review-tooltip", "data-reason": reason },
                props.children("tooltip-description")
            );
        };
        return { ReviewTooltip };
    }
);

interface PermissionRequest {
    entity: string;
    action: string;
}

const permission = vi.hoisted(() => {
    return { allowed: true, requests: [] as PermissionRequest[] };
});

vi.mock("@webiny/app-website-builder/presentation/security/HasPermission.js", async () => {
    const React = await import("react");
    interface PermissionGateProps {
        entity: string;
        action: string;
        children: React.ReactNode;
    }
    const HasPermission = (props: PermissionGateProps) => {
        permission.requests.push({ entity: props.entity, action: props.action });
        if (!permission.allowed) {
            return null;
        }
        return React.createElement(React.Fragment, null, props.children);
    };
    return { HasPermission };
});

vi.mock("@webiny/app-website-builder/BaseEditor/config/Layout.js", async () => {
    const React = await import("react");
    const { makeDecoratable } = await import("@webiny/react-composition");
    const Layout = makeDecoratable("EditorLayout", () => {
        return React.createElement("div", { "data-testid": "base-layout" });
    });
    return { Layout };
});

const { Ui } = PageEditorConfig;

interface PublishCase {
    kind: FakeReviewKind;
    page: WbStatus;
    base: boolean;
    enabled: boolean;
    disabled: boolean;
}

/**
 * `base` is the base Publish (only for a workflow-less namespace on an editable canvas), `enabled` the
 * workflows Publish that publishes, `disabled` the focusable disabled one. The reasons are not
 * repeated here: they come from the real `TargetReviewEditorRules.of` through the fixture and are pinned by Task 13.
 */
const MATRIX: PublishCase[] = [
    { kind: "loading", page: "draft", base: false, enabled: false, disabled: true },
    { kind: "loading", page: "published", base: false, enabled: false, disabled: false },
    { kind: "loading", page: "unpublished", base: false, enabled: false, disabled: true },
    { kind: "failed", page: "draft", base: false, enabled: false, disabled: true },
    { kind: "failed", page: "published", base: false, enabled: false, disabled: false },
    { kind: "failed", page: "unpublished", base: false, enabled: false, disabled: true },
    { kind: "noWorkflow", page: "draft", base: true, enabled: false, disabled: false },
    { kind: "noWorkflow", page: "published", base: false, enabled: false, disabled: false },
    { kind: "noWorkflow", page: "unpublished", base: false, enabled: false, disabled: false },
    { kind: "none", page: "draft", base: false, enabled: false, disabled: true },
    { kind: "none", page: "published", base: false, enabled: false, disabled: false },
    { kind: "none", page: "unpublished", base: false, enabled: true, disabled: false },
    { kind: "inProgress", page: "draft", base: false, enabled: false, disabled: true },
    { kind: "inProgress", page: "published", base: false, enabled: false, disabled: false },
    { kind: "inProgress", page: "unpublished", base: false, enabled: false, disabled: true },
    { kind: "approved", page: "draft", base: false, enabled: true, disabled: false },
    { kind: "approved", page: "published", base: false, enabled: false, disabled: false },
    { kind: "approved", page: "unpublished", base: false, enabled: true, disabled: false },
    { kind: "rejected", page: "draft", base: false, enabled: false, disabled: true },
    { kind: "rejected", page: "published", base: false, enabled: false, disabled: false },
    { kind: "rejected", page: "unpublished", base: false, enabled: false, disabled: true }
];

type ConfirmAnswer = "accept" | "cancel";

interface ConfirmCall {
    name: string;
    params: Record<string, unknown>;
}

const mountPublish = (
    pageStatus: WbStatus,
    kind: FakeReviewKind,
    canForcePublish: boolean = false,
    answer: ConfirmAnswer = "accept"
) => {
    const handle = createFakeSession(kind, pageStatus === "unpublished", canForcePublish);
    const container = new Container();
    container.registerInstance(WbPageReview, handle.session);
    const confirmCalls: ConfirmCall[] = [];
    container.registerInstance(Confirmation, {
        confirm: async (
            name: string,
            params?: Record<string, unknown>,
            execute?: () => Promise<unknown>
        ) => {
            confirmCalls.push({ name, params: params ?? {} });
            if (answer === "cancel" || !execute) {
                return false;
            }
            return execute();
        }
    } as Confirmation.Interface);
    const editor = createPageEditor(pageStatus);

    render(
        <WbEditorHarness container={container} editor={editor} groups={["actions"]}>
            <PageEditorLayout />
            <Ui.Layout />
            <PageBasePublishDecorator />
            <InternalPageEditorConfig>
                <Ui.TopBar.Action name={"sentinel"} element={<span data-testid={"sentinel"} />} />
                <Ui.IsNotReadOnly>
                    <Ui.TopBar.Action
                        name={"buttonPublish"}
                        element={<span data-testid={"base-publish"} />}
                    />
                </Ui.IsNotReadOnly>
            </InternalPageEditorConfig>
            <PageEditorConfig>
                <PageReviewPublishAction />
            </PageEditorConfig>
        </WbEditorHarness>
    );

    return { ...handle, editor, confirmCalls };
};

const getDisabledButtons = (): HTMLElement[] => {
    return Array.from(document.querySelectorAll<HTMLElement>("button[aria-disabled='true']"));
};

describe("Publish by review status and page status", () => {
    afterEach(() => {
        cleanup();
        permission.allowed = true;
        permission.requests = [];
        force.publishPage.mockClear();
        force.goToRoute.mockClear();
        force.showSuccessToast.mockClear();
    });

    it.each(MATRIX)(
        "$kind review on a $page page",
        async ({ kind, page, base, enabled, disabled }) => {
            const { presenter } = mountPublish(page, kind);
            await screen.findByTestId("sentinel");

            await waitFor(() => {
                expect(screen.queryAllByTestId("base-publish")).toHaveLength(base ? 1 : 0);
                expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(enabled ? 1 : 0);
                expect(getDisabledButtons()).toHaveLength(disabled ? 1 : 0);
            });

            if (disabled) {
                const button = getDisabledButtons()[0];
                const tooltip = button.closest("[data-testid='review-tooltip']");
                const reason = presenter.vm.publishDisabledReason;
                expect(reason).not.toBeNull();
                expect(tooltip?.getAttribute("data-reason")).toBe(reason);
            }
        }
    );

    it("an approved, unpublished page shows an enabled Publish although the canvas is read-only", async () => {
        const { editor } = mountPublish("unpublished", "approved");
        await screen.findByTestId("sentinel");

        await waitFor(() => {
            expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(1);
        });
        expect(editor.getEditorState().read().isReadOnly).toBe(true);
        expect(screen.queryAllByTestId("base-publish")).toHaveLength(0);
    });

    it("an unpublished page with no review shows an enabled Publish: it was reviewed before it was published (Q19)", async () => {
        const { editor } = mountPublish("unpublished", "none");
        await screen.findByTestId("sentinel");

        await waitFor(() => {
            expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(1);
        });
        expect(editor.getEditorState().read().isReadOnly).toBe(true);
        expect(getDisabledButtons()).toHaveLength(0);
        expect(screen.queryAllByTestId("base-publish")).toHaveLength(0);
    });

    it("follows the review while the editor is open: approval turns the disabled Publish on", async () => {
        const { setKind } = mountPublish("draft", "inProgress");
        await screen.findByTestId("sentinel");
        await waitFor(() => {
            expect(getDisabledButtons()).toHaveLength(1);
        });

        act(() => {
            setKind("approved");
        });

        await waitFor(() => {
            expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(1);
        });
        expect(getDisabledButtons()).toHaveLength(0);
    });

    it("shows no workflows Publish to a user without the page publish permission", async () => {
        permission.allowed = false;
        mountPublish("draft", "approved");
        await screen.findByTestId("sentinel");
        await act(async () => {});

        expect(permission.requests).toContainEqual({ entity: "page", action: "publish" });
        expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(0);
        expect(getDisabledButtons()).toHaveLength(0);
    });

    describe("force publish", () => {
        const clickPublish = async () => {
            const button = await screen.findByRole("button", { name: /^Publish$/ });
            await act(async () => {
                fireEvent.click(button);
            });
        };

        it.each([
            ["inProgress", FORCE_PUBLISH_PAGE_ACTIVE_REVIEW_TEXT],
            ["none", FORCE_PUBLISH_PAGE_NO_REVIEW_TEXT]
        ] as [FakeReviewKind, string][])(
            "a listed user's Publish confirms first (%s)",
            async (kind, text) => {
                const { confirmCalls } = mountPublish("draft", kind, true);
                await screen.findByTestId("sentinel");

                expect(screen.queryAllByTestId("enabled-publish")).toHaveLength(0);
                expect(force.publishPage).not.toHaveBeenCalled();

                await clickPublish();

                expect(confirmCalls).toEqual([{ name: FORCE_PUBLISH_DIALOG, params: { text } }]);
                expect(force.publishPage).toHaveBeenCalledWith({ id: "page-1#0001" });
            }
        );

        it("after the forced publish shows the toast and goes to the page list", async () => {
            mountPublish("draft", "inProgress", true);
            await screen.findByTestId("sentinel");

            await clickPublish();

            expect(force.showSuccessToast).toHaveBeenCalledWith({
                title: "Page was published successfully!"
            });
            expect(force.goToRoute).toHaveBeenCalledWith(expect.anything(), {
                folderId: "root"
            });
        });

        it("on cancel does not publish, toast or navigate", async () => {
            const { confirmCalls } = mountPublish("draft", "inProgress", true, "cancel");
            await screen.findByTestId("sentinel");

            await clickPublish();

            expect(confirmCalls).toHaveLength(1);
            expect(force.publishPage).not.toHaveBeenCalled();
            expect(force.showSuccessToast).not.toHaveBeenCalled();
            expect(force.goToRoute).not.toHaveBeenCalled();
        });

        it.each(["approved", "overridden", "noWorkflow"] as FakeReviewKind[])(
            "no confirmation for %s: the usual Publish renders",
            async kind => {
                const { confirmCalls } = mountPublish("draft", kind, true);
                await screen.findByTestId("sentinel");

                await waitFor(() => {
                    const shown =
                        screen.queryAllByTestId("enabled-publish").length +
                        screen.queryAllByTestId("base-publish").length;
                    expect(shown).toBe(1);
                });
                expect(confirmCalls).toHaveLength(0);
            }
        );
    });
});
