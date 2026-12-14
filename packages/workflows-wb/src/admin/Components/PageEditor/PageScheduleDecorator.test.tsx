// @vitest-environment jsdom
import React from "react";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { InternalPageEditorConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import { PageEditorConfig } from "@webiny/app-website-builder/presentation/pages/PageEditor/PageEditorConfig.js";
import { WbPageReview } from "~/admin/features/editorReview/abstractions.js";
import { WbEditorHarness } from "~/admin/testing/WbEditorHarness.js";
import { createFakeSession } from "~/admin/testing/createFakeSession.js";
import { createPageEditor } from "~/admin/testing/createPageEditor.js";
import type { FakeReviewKind } from "~/admin/testing/createFakeVm.js";
import type { WbStatus } from "@webiny/app-website-builder/constants.js";
import { PageScheduleDecorator } from "./PageScheduleDecorator.js";

const { Ui } = PageEditorConfig;

const mountSchedule = (
    kind: FakeReviewKind,
    pageStatus: WbStatus = "draft",
    canForcePublish: boolean = false
) => {
    const handle = createFakeSession(kind, false, canForcePublish);
    const container = new Container();
    container.registerInstance(WbPageReview, handle.session);

    render(
        <WbEditorHarness
            container={container}
            editor={createPageEditor(pageStatus)}
            groups={["dropdownActions"]}
        >
            <PageScheduleDecorator />
            <InternalPageEditorConfig>
                <Ui.TopBar.DropdownAction
                    name={"scheduler"}
                    element={<span data-testid={"schedule"} />}
                />
                <Ui.TopBar.DropdownAction
                    name={"other"}
                    element={<span data-testid={"other-action"} />}
                />
            </InternalPageEditorConfig>
        </WbEditorHarness>
    );
};

interface ScheduleCase {
    kind: FakeReviewKind;
    shown: boolean;
}

const CASES: ScheduleCase[] = [
    { kind: "loading", shown: false },
    { kind: "failed", shown: false },
    { kind: "noWorkflow", shown: true },
    { kind: "none", shown: false },
    { kind: "inProgress", shown: false },
    { kind: "approved", shown: true },
    { kind: "rejected", shown: false }
];

describe("PageScheduleDecorator", () => {
    afterEach(() => {
        cleanup();
    });

    it.each(CASES)("$kind review: Schedule shown is $shown", async ({ kind, shown }) => {
        mountSchedule(kind);
        // The other action renders in the same pass, so the Schedule count is settled.
        await screen.findByTestId("other-action");

        expect(screen.queryAllByTestId("schedule")).toHaveLength(shown ? 1 : 0);
    });

    it.each(["none", "inProgress", "rejected", "loading"] as FakeReviewKind[])(
        "%s review: keeps Schedule (unpublish) of a published page",
        async kind => {
            mountSchedule(kind, "published");
            await screen.findByTestId("other-action");

            expect(screen.queryAllByTestId("schedule")).toHaveLength(1);
        }
    );

    it.each(["none", "inProgress", "rejected"] as FakeReviewKind[])(
        "%s review: hides Schedule for a force-publishable page (allowsPublishing true, allowsScheduling false)",
        async kind => {
            mountSchedule(kind, "draft", true);
            await screen.findByTestId("other-action");

            expect(screen.queryAllByTestId("schedule")).toHaveLength(0);
        }
    );

    it("approved review: keeps Schedule for a listed user", async () => {
        mountSchedule("approved", "draft", true);
        await screen.findByTestId("other-action");

        expect(screen.queryAllByTestId("schedule")).toHaveLength(1);
    });
});
