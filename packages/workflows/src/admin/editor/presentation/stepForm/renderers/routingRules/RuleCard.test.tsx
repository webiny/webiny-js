// @vitest-environment jsdom
import React from "react";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import { screen } from "@testing-library/react";
import { within } from "@testing-library/react";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import { RoutingRuleDraft } from "~/admin/editor/model/rules/RoutingRuleDraft.js";
import type { RuleIssue } from "~/admin/editor/model/rules/RuleIssue.js";
import { createPickerOption } from "~/admin/editor/testing/createPickerOption.js";
import { createAppFolder } from "~/admin/editor/testing/editorFixtures.js";
import { createWorkflowUserSummary } from "~/admin/editor/testing/editorFixtures.js";
import { createReferenceLabel } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleValue } from "~/admin/editor/testing/ruleFixtures.js";
import { createRuleReferences } from "~/admin/editor/testing/ruleFixtures.js";
import { createFolderOptions } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { createReferenceOptionsVm } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { createUserOptions } from "~/admin/editor/testing/fakeReferenceOptionsPresenter.js";
import { StepFormKit } from "~/admin/editor/testing/stepFormKit.js";
import { createTeamOptions } from "~/admin/editor/testing/createTeamOptions.js";
import { WORKFLOW_PICKER_STUB_SEARCH } from "~/admin/editor/testing/workflowPickerStub.js";
import { renderWithContainer } from "~/admin/review/testing/renderWithContainer.js";
import type { RuleReferences } from "~/admin/editor/model/rules/RuleReferences.js";
import type { UserOptionsState } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import type { WorkflowTeamOptions } from "~/admin/editor/presentation/referenceOptions/abstractions.js";
import { RuleCard } from "./RuleCard.js";
import type { RuleCardProps } from "./RuleCard.js";

vi.mock("~/admin/components/picker/WorkflowPicker.js", async () => {
    const stub = await import("~/admin/editor/testing/workflowPickerStub.js");
    return { WorkflowPicker: stub.WorkflowPickerStub };
});

const LEGAL = createPickerOption({ id: "team-1", label: "Legal", icon: "group" });
const MARKETING = createPickerOption({ id: "team-2", label: "Marketing", icon: "group" });
const IVAN = createWorkflowUserSummary({
    id: "user-1",
    displayName: "Ivan Horvat",
    teamIds: ["team-1"]
});
const ANA = createWorkflowUserSummary({
    id: "user-2",
    displayName: "Ana Kovač",
    teamIds: ["team-1", "team-2"]
});
const CAMPAIGNS = createAppFolder({ id: "folder-1", path: "/Campaigns" });
const HINT = "You can't see this folder. The condition stays as it is unless you remove it.";

interface KitOverrides {
    references?: RuleReferences;
    teams?: Partial<WorkflowTeamOptions>;
    members?: UserOptionsState;
}

// The presenters a card reads: two reviewing teams, two users, two team options and one folder.
const createKit = (overrides: KitOverrides = {}): StepFormKit => {
    const kit = new StepFormKit();
    kit.drawer.setVm({ assignment: { stepTeamIds: ["team-1", "team-2"], strategy: "none" } });
    kit.referenceOptions.setVm(
        createReferenceOptionsVm({
            teams: createTeamOptions({ options: [LEGAL, MARKETING], ...overrides.teams }),
            users: createUserOptions({ items: [IVAN, ANA] }),
            folders: createFolderOptions({ items: [CAMPAIGNS] }),
            folderType: "cms:article",
            references: overrides.references ?? createRuleReferences()
        })
    );
    kit.referenceOptions.setMembers(overrides.members ?? createUserOptions({ items: [IVAN, ANA] }));
    return kit;
};

const createProps = (overrides: Partial<RuleCardProps> = {}): RuleCardProps => {
    return {
        rule: createRuleValue({ id: "rule-1" }),
        index: 0,
        total: 2,
        readOnly: false,
        issues: [],
        errors: [],
        onChange: vi.fn(),
        onRemoveFolder: vi.fn(),
        onMoveUp: vi.fn(),
        onMoveDown: vi.fn(),
        onDelete: vi.fn(),
        ...overrides
    };
};

const renderCard = (props: RuleCardProps, kit: StepFormKit = createKit()) => {
    return renderWithContainer(<RuleCard {...props} />, kit.container);
};

const getPicker = (label: string) => {
    return screen.getByTestId(`picker-${label}`);
};

const getOptionDetails = (label: string): PickerOption[] => {
    return JSON.parse(getPicker(label).getAttribute("data-option-details") ?? "[]");
};

const createRestrictedFolderKit = (): StepFormKit => {
    return createKit({
        references: createRuleReferences({
            folders: [
                createReferenceLabel({ id: "f9", label: "Restricted folder", state: "restricted" })
            ]
        })
    });
};

const restrictedFolderProps = (overrides: Partial<RuleCardProps> = {}): RuleCardProps => {
    return createProps({
        rule: createRuleValue({
            folder: { id: "f9", type: "cms:article", includeDescendants: true }
        }),
        ...overrides
    });
};

describe("RuleCard: header and buttons (R313)", () => {
    afterEach(() => {
        cleanup();
    });

    it("is a section named Rule {n} with the number from its position", () => {
        renderCard(createProps({ index: 1, total: 3 }));

        expect(screen.getByRole("region", { name: "Rule 2" })).toBeDefined();
        expect(screen.getByText("Rule 2")).toBeDefined();
    });

    it("groups its three buttons as the rule actions", () => {
        renderCard(createProps({ index: 1, total: 3 }));

        const group = screen.getByRole("group", { name: "Rule actions" });
        const names = within(group)
            .getAllByRole("button")
            .map(button => button.getAttribute("aria-label"));
        expect(names).toEqual(["Move rule up", "Move rule down", "Delete rule"]);
    });

    it("calls the move and delete callbacks from its three buttons", () => {
        const props = createProps({ index: 1, total: 3 });
        renderCard(props);

        fireEvent.click(screen.getByRole("button", { name: "Move rule up" }));
        fireEvent.click(screen.getByRole("button", { name: "Move rule down" }));
        fireEvent.click(screen.getByRole("button", { name: "Delete rule" }));

        expect(props.onMoveUp).toHaveBeenCalledTimes(1);
        expect(props.onMoveDown).toHaveBeenCalledTimes(1);
        expect(props.onDelete).toHaveBeenCalledTimes(1);
    });

    it("disables Move rule up on the first card and Move rule down on the last", () => {
        renderCard(createProps({ index: 0, total: 1 }));

        const up: HTMLButtonElement = screen.getByRole("button", { name: "Move rule up" });
        const down: HTMLButtonElement = screen.getByRole("button", { name: "Move rule down" });
        const remove: HTMLButtonElement = screen.getByRole("button", { name: "Delete rule" });
        expect(up.disabled).toBe(true);
        expect(down.disabled).toBe(true);
        expect(remove.disabled).toBe(false);
    });

    it("disables the three buttons for a read-only step", () => {
        renderCard(createProps({ index: 1, total: 3, readOnly: true }));

        for (const name of ["Move rule up", "Move rule down", "Delete rule"]) {
            const button: HTMLButtonElement = screen.getByRole("button", { name });
            expect(button.disabled).toBe(true);
        }
    });
});

describe("RuleCard: summary (R313)", () => {
    afterEach(() => {
        cleanup();
    });

    it("shows what describeRule says of the rule with the references", () => {
        const references = createRuleReferences({
            teams: [createReferenceLabel({ id: "team-2", label: "Marketing" })]
        });
        const rule = createRuleValue({ requesterTeamId: "team-2" });
        renderCard(createProps({ rule }), createKit({ references }));

        expect(screen.getByTestId("rule-summary").textContent).toBe(
            RoutingRuleDraft.describe(rule, references)
        );
        expect(screen.getByTestId("rule-summary").textContent).toContain("Marketing");
    });

    it("says that other conditions apply when the rule keeps a condition the editor cannot show", () => {
        const kit = createKit({
            references: createRuleReferences({
                teams: [createReferenceLabel({ id: "team-2", label: "Marketing" })]
            })
        });
        const withEditable = createRuleValue({
            requesterTeamId: "team-2",
            preserved: { conditions: { modelId: "article" } }
        });
        renderCard(createProps({ rule: withEditable }), kit);

        expect(screen.getByTestId("rule-summary").textContent).toContain("and other conditions");

        cleanup();
        const onlyPreserved = createRuleValue({
            preserved: { conditions: { modelId: "article" } }
        });
        renderCard(createProps({ rule: onlyPreserved }), kit);

        expect(screen.getByTestId("rule-summary").textContent).toContain(
            "If other conditions match"
        );
        expect(screen.getByTestId("rule-summary").textContent).not.toMatch(/^Always/);
    });
});

describe("RuleCard: compact fields (design 4.2)", () => {
    afterEach(() => {
        cleanup();
    });

    it("uses the 32px pickers without the clear button, with the Any rows shown as values", () => {
        renderCard(createProps());

        const optional = ["Requester is", "Requester is in team", "Content is in folder"];
        for (const label of optional) {
            const picker = getPicker(label);
            expect(picker.getAttribute("data-size")).toBe("md");
            expect(picker.getAttribute("data-any-as-value")).toBe("true");
            expect(picker.getAttribute("data-clearable")).toBe("false");
        }
        const target = getPicker("Then assign to");
        expect(target.getAttribute("data-size")).toBe("md");
        expect(target.getAttribute("data-clearable")).toBe("false");
    });
});

describe("RuleCard: the summary of a target outside the reviewing teams (R307)", () => {
    afterEach(() => {
        cleanup();
    });

    it("marks a person who left the reviewing teams in the summary and the picker", () => {
        const references = createRuleReferences({
            users: [createReferenceLabel({ id: "user-9", label: "Marko Babić" })],
            userTeamIds: { "user-9": ["team-9"] }
        });
        const rule = createRuleValue({ id: "rule-1", target: { type: "user", id: "user-9" } });
        renderCard(createProps({ rule }), createKit({ references }));

        expect(screen.getByTestId("rule-summary").textContent).toBe(
            "Always → Marko Babić (not in reviewing teams)"
        );
        expect(getPicker("Then assign to").getAttribute("data-selected")).toBe(
            "Marko Babić (not in reviewing teams)"
        );
    });
});

describe("RuleCard: the requester fields (R307)", () => {
    afterEach(() => {
        cleanup();
    });

    it("labels the user picker Requester is, with Anyone as placeholder and clear row, and lists the users", () => {
        renderCard(createProps());

        const picker = getPicker("Requester is");
        expect(picker.getAttribute("data-placeholder")).toBe("Anyone");
        expect(picker.getAttribute("data-any-label")).toBe("Anyone");
        expect(picker.getAttribute("data-options")).toBe("user-1,user-2");
    });

    it("sets and clears the requester user", () => {
        const props = createProps({ rule: createRuleValue({ requesterUserId: "user-1" }) });
        renderCard(props);

        expect(getPicker("Requester is").getAttribute("data-selected")).toBe("Ivan Horvat");

        fireEvent.click(screen.getByRole("button", { name: "Requester is: choose Ana Kovač" }));
        fireEvent.click(screen.getByRole("button", { name: "Requester is: clear" }));

        expect(props.onChange).toHaveBeenNthCalledWith(1, { requesterUserId: "user-2" });
        expect(props.onChange).toHaveBeenNthCalledWith(2, { requesterUserId: null });
    });

    it("shows a deleted requester user as muted Deleted user (copy gap 2)", () => {
        const kit = createKit({
            references: createRuleReferences({
                users: [
                    createReferenceLabel({ id: "user-9", label: "Deleted user", state: "deleted" })
                ]
            })
        });
        renderCard(createProps({ rule: createRuleValue({ requesterUserId: "user-9" }) }), kit);

        const picker = getPicker("Requester is");
        expect(picker.getAttribute("data-selected")).toBe("Deleted user");
        expect(picker.getAttribute("data-selected-muted")).toBe("true");
    });

    it("labels the team picker Requester is in team, with Any team, over the team search results", () => {
        renderCard(createProps());

        const picker = getPicker("Requester is in team");
        expect(picker.getAttribute("data-placeholder")).toBe("Any team");
        expect(picker.getAttribute("data-any-label")).toBe("Any team");
        expect(picker.getAttribute("data-options")).toBe("team-1,team-2");
    });

    it("sets and clears the requester team and forwards a team search", () => {
        const kit = createKit();
        const props = createProps();
        renderCard(props, kit);

        fireEvent.click(
            screen.getByRole("button", { name: "Requester is in team: choose Marketing" })
        );
        fireEvent.click(screen.getByRole("button", { name: "Requester is in team: clear" }));
        fireEvent.click(screen.getByRole("button", { name: "Requester is in team: search" }));

        expect(props.onChange).toHaveBeenNthCalledWith(1, { requesterTeamId: "team-2" });
        expect(props.onChange).toHaveBeenNthCalledWith(2, { requesterTeamId: null });
        expect(kit.referenceOptions.searchTeams).toHaveBeenCalledWith(WORKFLOW_PICKER_STUB_SEARCH);
    });

    it("shows a saved requester team the search does not contain through the references, a deleted one muted", () => {
        const kit = createKit({
            teams: { options: [LEGAL] },
            references: createRuleReferences({
                teams: [
                    createReferenceLabel({ id: "team-3", label: "Press" }),
                    createReferenceLabel({ id: "team-9", label: "Deleted team", state: "deleted" })
                ]
            })
        });
        renderCard(createProps({ rule: createRuleValue({ requesterTeamId: "team-3" }) }), kit);

        expect(getPicker("Requester is in team").getAttribute("data-selected")).toBe("Press");

        cleanup();
        renderCard(createProps({ rule: createRuleValue({ requesterTeamId: "team-9" }) }), kit);

        const deleted = getPicker("Requester is in team");
        expect(deleted.getAttribute("data-selected")).toBe("Deleted team");
        expect(deleted.getAttribute("data-selected-muted")).toBe("true");
        expect(deleted.getAttribute("data-selected-icon")).toBe("group_off");
    });

    it("shows the options banner in place of the team picker when the team search failed", () => {
        const kit = createKit({ teams: { failed: true } });
        renderCard(createProps(), kit);

        expect(screen.queryByTestId("picker-Requester is in team")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(kit.referenceOptions.retryTeams).toHaveBeenCalledTimes(1);
    });
});

describe("RuleCard: the folder fields (R292, R295, QBZ-15)", () => {
    afterEach(() => {
        cleanup();
    });

    it("labels the folder picker Content is in folder, with Any folder, over the folder paths", () => {
        renderCard(createProps());

        const picker = getPicker("Content is in folder");
        expect(picker.getAttribute("data-placeholder")).toBe("Any folder");
        expect(picker.getAttribute("data-any-label")).toBe("Any folder");
        expect(picker.getAttribute("data-options")).toBe("folder-1");
    });

    it("sets a picked folder with the app's folder type and the subfolders flag it had, and clears it to null", () => {
        const rule = createRuleValue({
            folder: { id: "folder-9", type: "cms:old", includeDescendants: true }
        });
        const props = createProps({ rule });
        renderCard(props);

        fireEvent.click(
            screen.getByRole("button", { name: "Content is in folder: choose /Campaigns" })
        );
        fireEvent.click(screen.getByRole("button", { name: "Content is in folder: clear" }));

        expect(props.onChange).toHaveBeenNthCalledWith(1, {
            folder: { id: "folder-1", type: "cms:article", includeDescendants: true }
        });
        expect(props.onChange).toHaveBeenNthCalledWith(2, { folder: null });
    });

    it("starts a newly picked folder without subfolders", () => {
        const props = createProps();
        renderCard(props);

        fireEvent.click(
            screen.getByRole("button", { name: "Content is in folder: choose /Campaigns" })
        );

        expect(props.onChange).toHaveBeenCalledWith({
            folder: { id: "folder-1", type: "cms:article", includeDescendants: false }
        });
    });

    it("disables Include subfolders while there is no folder", () => {
        renderCard(createProps());

        const checkbox: HTMLButtonElement = screen.getByRole("switch", {
            name: "Include subfolders"
        });
        expect(checkbox.disabled).toBe(true);
        expect(checkbox.getAttribute("aria-checked")).toBe("false");
    });

    it("shows the saved subfolders flag and writes the toggle into the folder", () => {
        const folder = { id: "folder-1", type: "cms:article", includeDescendants: false };
        const props = createProps({ rule: createRuleValue({ folder }) });
        renderCard(props);

        const checkbox: HTMLButtonElement = screen.getByRole("switch", {
            name: "Include subfolders"
        });
        expect(checkbox.disabled).toBe(false);
        expect(checkbox.getAttribute("aria-checked")).toBe("false");

        fireEvent.click(checkbox);

        expect(props.onChange).toHaveBeenCalledWith({
            folder: { id: "folder-1", type: "cms:article", includeDescendants: true }
        });
    });

    it("keeps the folder's own type when only the subfolders flag changes (R295)", () => {
        const folder = { id: "folder-1", type: "cms:other", includeDescendants: false };
        const props = createProps({ rule: createRuleValue({ folder }) });
        renderCard(props);

        fireEvent.click(screen.getByRole("switch", { name: "Include subfolders" }));

        expect(props.onChange).toHaveBeenCalledWith({
            folder: { id: "folder-1", type: "cms:other", includeDescendants: true }
        });
    });

    it("shows a restricted folder as a disabled Restricted folder with Remove, the hint and the saved subfolders flag read-only", () => {
        const props = restrictedFolderProps();
        renderCard(props, createRestrictedFolderKit());

        const picker = getPicker("Content is in folder");
        expect(picker.getAttribute("data-selected")).toBe("Restricted folder");
        expect(picker.getAttribute("data-disabled")).toBe("true");
        expect(screen.getByText(HINT)).toBeDefined();
        const checkbox: HTMLButtonElement = screen.getByRole("switch", {
            name: "Include subfolders"
        });
        expect(checkbox.disabled).toBe(true);
        expect(checkbox.getAttribute("aria-checked")).toBe("true");

        fireEvent.click(screen.getByRole("button", { name: "Remove" }));

        expect(props.onRemoveFolder).toHaveBeenCalledTimes(1);
        expect(props.onChange).not.toHaveBeenCalled();
    });

    it("shows a deleted folder as Deleted folder and a warning", () => {
        const kit = createKit({
            references: createRuleReferences({
                folders: [
                    createReferenceLabel({ id: "f8", label: "Deleted folder", state: "deleted" })
                ]
            })
        });
        const issues: RuleIssue[] = [
            {
                ruleId: "rule-1",
                index: 0,
                kind: "warning",
                field: "folder",
                message: "The folder no longer exists."
            }
        ];
        const rule = createRuleValue({
            folder: { id: "f8", type: "cms:article", includeDescendants: false }
        });
        renderCard(createProps({ rule, issues }), kit);

        expect(getPicker("Content is in folder").getAttribute("data-selected")).toBe(
            "Deleted folder"
        );
        expect(screen.getByText("Rule 1: The folder no longer exists.")).toBeDefined();
    });
});

describe("RuleCard: the target field (R296, R299, R307)", () => {
    afterEach(() => {
        cleanup();
    });

    it("is required, with its placeholder and no helper text, and lists the pools and the members", () => {
        renderCard(createProps());

        const picker = getPicker("Then assign to");
        expect(picker.getAttribute("data-required")).toBe("true");
        expect(picker.getAttribute("data-placeholder")).toBe("Search reviewers or teams");
        expect(picker.getAttribute("data-description")).toBe("");
        expect(getOptionDetails("Then assign to").map(option => option.label)).toEqual([
            "Legal team pool",
            "Marketing team pool",
            "Ivan Horvat",
            "Ana Kovač"
        ]);
        expect(picker.getAttribute("data-any-label")).toBe("");
    });

    it("shows the saved target: a pool, then a member", () => {
        renderCard(
            createProps({ rule: createRuleValue({ target: { type: "team", id: "team-2" } }) })
        );

        expect(getPicker("Then assign to").getAttribute("data-value")).toBe("team:team-2");
        expect(getPicker("Then assign to").getAttribute("data-selected")).toBe(
            "Marketing team pool"
        );

        cleanup();
        renderCard(
            createProps({ rule: createRuleValue({ target: { type: "user", id: "user-2" } }) })
        );

        expect(getPicker("Then assign to").getAttribute("data-value")).toBe("user:user-2");
        expect(getPicker("Then assign to").getAttribute("data-selected")).toBe("Ana Kovač");
    });

    it("sets a user target, a team target and clears the target", () => {
        const props = createProps();
        renderCard(props);

        fireEvent.click(screen.getByRole("button", { name: "Then assign to: choose Ana Kovač" }));
        fireEvent.click(
            screen.getByRole("button", { name: "Then assign to: choose Marketing team pool" })
        );
        fireEvent.click(screen.getByRole("button", { name: "Then assign to: clear" }));

        expect(props.onChange).toHaveBeenNthCalledWith(1, {
            target: { type: "user", id: "user-2" }
        });
        expect(props.onChange).toHaveBeenNthCalledWith(2, {
            target: { type: "team", id: "team-2" }
        });
        expect(props.onChange).toHaveBeenNthCalledWith(3, { target: null });
    });

    it("searches the members of the reviewing teams", () => {
        const kit = createKit({ members: createUserOptions({ items: [IVAN] }) });
        renderCard(createProps(), kit);

        fireEvent.click(screen.getByRole("button", { name: "Then assign to: search" }));

        expect(kit.referenceOptions.searchTargetMembers).toHaveBeenCalledWith(
            ["team-1", "team-2"],
            WORKFLOW_PICKER_STUB_SEARCH
        );
    });

    it("lists a target that left the reviewing teams as {Name} (not in reviewing teams)", () => {
        const left = createWorkflowUserSummary({
            id: "user-3",
            displayName: "Luka Perić",
            teamIds: ["team-9"]
        });
        const kit = createKit({
            members: createUserOptions({ items: [IVAN], selected: [left] })
        });
        renderCard(
            createProps({ rule: createRuleValue({ target: { type: "user", id: "user-3" } }) }),
            kit
        );

        expect(getPicker("Then assign to").getAttribute("data-selected")).toBe(
            "Luka Perić (not in reviewing teams)"
        );
    });

    it("shows a deleted user target as muted Deleted user", () => {
        const kit = createKit({
            references: createRuleReferences({
                users: [
                    createReferenceLabel({ id: "user-9", label: "Deleted user", state: "deleted" })
                ]
            })
        });
        renderCard(
            createProps({ rule: createRuleValue({ target: { type: "user", id: "user-9" } }) }),
            kit
        );

        const picker = getPicker("Then assign to");
        expect(picker.getAttribute("data-selected")).toBe("Deleted user");
        expect(picker.getAttribute("data-selected-muted")).toBe("true");
        expect(picker.getAttribute("data-selected-icon")).toBe("person_off");
    });

    it("shows a rule with no target as an empty field", () => {
        renderCard(createProps({ rule: createRuleValue({ target: null }) }));

        expect(getPicker("Then assign to").getAttribute("data-value")).toBe("");
        expect(getPicker("Then assign to").getAttribute("data-selected")).toBe("");
    });

    it("shows the options banner in place of the target picker when the members failed to load", () => {
        const kit = createKit({ members: createUserOptions({ failed: true }) });
        renderCard(createProps(), kit);

        expect(screen.queryByTestId("picker-Then assign to")).toBeNull();

        fireEvent.click(screen.getByRole("button", { name: "Try again" }));

        expect(kit.referenceOptions.retryTargetMembers).toHaveBeenCalledTimes(1);
    });
});

describe("RuleCard: issues and server errors (R299, R303, Q50)", () => {
    afterEach(() => {
        cleanup();
    });

    const targetError = (message: string): RuleIssue => {
        return { ruleId: "rule-1", index: 0, kind: "error", field: "target", message };
    };

    it("shows a live error under its field", () => {
        renderCard(createProps({ issues: [targetError("Choose who this rule assigns to.")] }));

        expect(getPicker("Then assign to").getAttribute("data-error")).toBe(
            "Choose who this rule assigns to."
        );
    });

    it("shows no error for a clean rule", () => {
        renderCard(createProps());

        expect(getPicker("Then assign to").getAttribute("data-error")).toBe("");
    });

    it("shows a server error of the target instead of the live one, once", () => {
        renderCard(
            createProps({
                issues: [targetError("Ivan Horvat is no longer in the reviewing teams.")],
                errors: [
                    {
                        ruleId: "rule-1",
                        field: "target",
                        message: "The target user is not a member of the step's teams."
                    }
                ]
            })
        );

        expect(getPicker("Then assign to").getAttribute("data-error")).toBe(
            "The target user is not a member of the step's teams."
        );
        expect(screen.queryByText("Ivan Horvat is no longer in the reviewing teams.")).toBeNull();
    });

    it("shows a server error on a requester or folder field under that field", () => {
        renderCard(
            createProps({
                errors: [
                    { ruleId: "rule-1", field: "requesterUser", message: "No such user." },
                    { ruleId: "rule-1", field: "requesterTeam", message: "No such team." },
                    { ruleId: "rule-1", field: "folder", message: "No such folder." }
                ]
            })
        );

        expect(getPicker("Requester is").getAttribute("data-error")).toBe("No such user.");
        expect(getPicker("Requester is in team").getAttribute("data-error")).toBe("No such team.");
        expect(getPicker("Content is in folder").getAttribute("data-error")).toBe(
            "No such folder."
        );
        expect(getPicker("Then assign to").getAttribute("data-error")).toBe("");
    });

    it("lists the warnings below the fields with the Rule prefix, and keeps the neutral border", () => {
        const issues: RuleIssue[] = [
            {
                ruleId: "rule-1",
                index: 0,
                kind: "warning",
                field: "requesterTeam",
                message: "The team was deleted."
            }
        ];
        renderCard(createProps({ issues }));

        expect(screen.getByText("Rule 1: The team was deleted.")).toBeDefined();
    });

    it("shows the warning of a rule next to its error, as the design does", () => {
        const issues: RuleIssue[] = [
            {
                ruleId: "rule-1",
                index: 0,
                kind: "error",
                field: "target",
                message: "The assigned user was deleted."
            },
            {
                ruleId: "rule-1",
                index: 0,
                kind: "warning",
                field: "requesterTeam",
                message: "The team was deleted."
            }
        ];
        renderCard(createProps({ issues }));

        expect(screen.getByText("Rule 1: The team was deleted.")).toBeDefined();
        expect(getPicker("Then assign to").getAttribute("data-error")).toBe(
            "The assigned user was deleted."
        );
    });

    it("renders no read-access warning, no exclusion note and no Unavailable option text (Q50)", () => {
        renderCard(createProps());

        const card = screen.getByRole("region", { name: "Rule 1" });
        expect(within(card).queryByText(/can't read/i)).toBeNull();
        expect(within(card).queryByText(/unavailable/i)).toBeNull();
        expect(within(card).queryByText(/excluded/i)).toBeNull();
        for (const option of getOptionDetails("Then assign to")) {
            expect(option.warning).toBeNull();
            expect(option.description ?? "").not.toMatch(/unavailable|excluded|can't read/i);
        }
    });
});

describe("RuleCard: read-only", () => {
    afterEach(() => {
        cleanup();
    });

    it("disables every picker and the subfolders checkbox", () => {
        const rule = createRuleValue({
            folder: { id: "folder-1", type: "cms:article", includeDescendants: false }
        });
        renderCard(createProps({ rule, readOnly: true }));

        for (const label of [
            "Requester is",
            "Requester is in team",
            "Content is in folder",
            "Then assign to"
        ]) {
            expect(getPicker(label).getAttribute("data-disabled")).toBe("true");
        }
        const checkbox: HTMLButtonElement = screen.getByRole("switch", {
            name: "Include subfolders"
        });
        expect(checkbox.disabled).toBe(true);
    });

    it("disables Remove on a restricted folder", () => {
        renderCard(restrictedFolderProps({ readOnly: true }), createRestrictedFolderKit());

        const remove: HTMLButtonElement = screen.getByRole("button", { name: "Remove" });
        expect(remove.disabled).toBe(true);
    });
});
