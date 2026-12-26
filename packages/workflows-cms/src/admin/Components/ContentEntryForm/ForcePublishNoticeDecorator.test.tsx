// @vitest-environment jsdom
import React from "react";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { Container } from "@webiny/di";
import { CompositionProvider } from "@webiny/react-composition";
import { DiContainerProvider } from "@webiny/app";
import { AdminUiProvider } from "@webiny/admin-ui";
import { PublishEntryConfirmDialog } from "@webiny/app-headless-cms/exports/admin/cms.js";
import { DialogParamsContext } from "@webiny/app-admin/components/Dialogs/DialogParamsContext.js";
import type { TargetReviewPresenter } from "@webiny/workflows/admin/review/presentation/targetReview/abstractions.js";
import { FORCE_PUBLISH_ACTIVE_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { FORCE_PUBLISH_NO_REVIEW_TEXT } from "@webiny/workflows/admin/review/publishingOverrides/forcePublishCopy.js";
import { ForcePublishNoticeDecorator } from "./ForcePublishNoticeDecorator.js";
import { CmsEntryReview } from "~/admin/features/editorReview/abstractions.js";
import { createEntry } from "~/admin/testing/createEntry.js";
import { createEntrySession } from "~/admin/testing/createEntrySession.js";
import { APPROVED } from "~/admin/testing/reviewStates.js";

const FORCED = { allowsPublishing: true, isForcePublish: true, targetRevisionId: "entry-1#0001" };

function renderDialog(reviewVm: Partial<TargetReviewPresenter.ViewModel>, entryId: string) {
    const container = new Container();
    container.registerInstance(CmsEntryReview, createEntrySession(reviewVm).session);
    const entry = createEntry({}, { id: entryId });

    render(
        <AdminUiProvider>
            <CompositionProvider>
                <DiContainerProvider container={container}>
                    <ForcePublishNoticeDecorator />
                    <DialogParamsContext.Provider
                        value={{
                            params: {
                                entry,
                                onConfirm: () => undefined,
                                onCancel: () => undefined
                            },
                            closeDialog: () => undefined
                        }}
                    >
                        <PublishEntryConfirmDialog />
                    </DialogParamsContext.Provider>
                </DiContainerProvider>
            </CompositionProvider>
        </AdminUiProvider>
    );
}

describe("ForcePublishNoticeDecorator", () => {
    it.each([
        ["inProgress", FORCE_PUBLISH_ACTIVE_REVIEW_TEXT],
        ["none", FORCE_PUBLISH_NO_REVIEW_TEXT]
    ] as const)("publish dialog shows the %s notice in the editor", async (reviewKind, text) => {
        renderDialog({ ...FORCED, reviewKind }, "entry-1#0001");

        expect(await screen.findByText(text)).toBeTruthy();
        expect(screen.getByText(/You are about to publish a record/)).toBeTruthy();
    });

    it.each([
        ["an approved review", { ...APPROVED, targetRevisionId: "entry-1#0001" }],
        ["an unlisted user", { isForcePublish: false, targetRevisionId: "entry-1#0001" }]
    ])("shows no notice for %s", async (_name, reviewVm) => {
        renderDialog({ ...reviewVm, reviewKind: "inProgress" }, "entry-1#0001");

        expect(await screen.findByText(/You are about to publish a record/)).toBeTruthy();
        expect(screen.queryByText(FORCE_PUBLISH_ACTIVE_REVIEW_TEXT)).toBeNull();
        expect(screen.queryByText(FORCE_PUBLISH_NO_REVIEW_TEXT)).toBeNull();
    });

    it("shows no notice for the list row of another entry", async () => {
        renderDialog({ ...FORCED, reviewKind: "inProgress" }, "entry-2#0001");

        expect(await screen.findByText(/You are about to publish a record/)).toBeTruthy();
        expect(screen.queryByText(FORCE_PUBLISH_ACTIVE_REVIEW_TEXT)).toBeNull();
    });
});
