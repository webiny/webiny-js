// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { render } from "@testing-library/react";
import type { BreadcrumbProps } from "@webiny/app-admin/config/AdminConfig/Breadcrumbs.js";
import { NavigationBreadcrumbsRoot } from "./NavigationBreadcrumbsRoot.js";
import { Routes } from "./routes.js";

const breadcrumbs: BreadcrumbProps[] = [];
const canAccess = vi.fn((_entity: string) => true);

vi.mock("@webiny/app-admin/exports/admin.js", () => ({
    AdminConfig: {
        Breadcrumb: (props: BreadcrumbProps) => {
            breadcrumbs.push(props);
            return null;
        }
    }
}));

vi.mock("./presentation/security/usePermissions.js", () => ({
    usePermissions: () => ({ canAccess })
}));

describe("NavigationBreadcrumbsRoot", () => {
    beforeEach(() => {
        breadcrumbs.length = 0;
        canAccess.mockReset();
    });

    afterEach(cleanup);

    it("links to the menu list for a user with menu access", () => {
        canAccess.mockReturnValue(true);
        render(<NavigationBreadcrumbsRoot />);
        expect(canAccess).toHaveBeenCalledWith("menu");
        expect(breadcrumbs.at(-1)).toEqual({
            name: "navigation",
            label: "Navigation",
            to: { route: Routes.List }
        });
    });

    it("has no link for a settings-only user", () => {
        canAccess.mockReturnValue(false);
        render(<NavigationBreadcrumbsRoot />);
        expect(breadcrumbs.at(-1)).toEqual({ name: "navigation", label: "Navigation" });
    });
});
