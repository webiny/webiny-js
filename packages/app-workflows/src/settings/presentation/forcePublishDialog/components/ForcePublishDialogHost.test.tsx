import React from "react";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { render } from "@testing-library/react";
import { createFakeForcePublishSource } from "~/settings/testing/forcePublishFixtures.js";
import { createOverride } from "~/settings/testing/forcePublishFixtures.js";
import { ForcePublishDialogHost } from "./ForcePublishDialogHost.js";

const presenter = vi.hoisted(() => ({
    init: vi.fn(),
    openAdd: vi.fn(),
    openEdit: vi.fn(),
    dispose: vi.fn()
}));

vi.mock("@webiny/app", () => ({ useFeature: () => ({ presenter }) }));
vi.mock("./ForcePublishDialog.js", () => ({ ForcePublishDialog: () => null }));

describe("ForcePublishDialogHost", () => {
    beforeEach(() => {
        Object.values(presenter).forEach(fn => fn.mockReset());
    });

    it("opens Add for the add request", () => {
        const source = createFakeForcePublishSource();

        render(<ForcePublishDialogHost source={source} mode="add" userId={null} app={null} />);

        expect(presenter.openAdd).toHaveBeenCalledTimes(1);
        expect(source.closeDialog).not.toHaveBeenCalled();
    });

    it("opens Edit for a row that exists", () => {
        const row = createOverride({ userId: "u1", app: "cms", targets: ["author"] });
        const source = createFakeForcePublishSource({ overrides: [row] });

        render(<ForcePublishDialogHost source={source} mode="edit" userId="u1" app="cms" />);

        expect(presenter.openEdit).toHaveBeenCalledWith(row);
        expect(presenter.openAdd).not.toHaveBeenCalled();
    });

    it("closes the dialog instead of opening Add when the edited row no longer exists", () => {
        const source = createFakeForcePublishSource({ overrides: [] });

        render(<ForcePublishDialogHost source={source} mode="edit" userId="u1" app="cms" />);

        expect(source.closeDialog).toHaveBeenCalledTimes(1);
        expect(presenter.openAdd).not.toHaveBeenCalled();
        expect(presenter.openEdit).not.toHaveBeenCalled();
    });
});
