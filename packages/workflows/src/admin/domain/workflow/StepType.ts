import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

export type StepTypeIconName = "group" | "bolt" | "auto_awesome" | "extension";

export type StepKind = "review" | "automation" | "ai" | "unknown";

/*
 * A step type as every screen shows it. The built-in types keep their UI names (D98) and icons
 * (design README 3); any other type shows the server's title, else its id, and one neutral icon.
 */
export class StepType {
    private static readonly UI_NAMES: Record<string, string> = {
        [REVIEW_STEP_TYPE]: "People",
        [AUTOMATION_STEP_TYPE]: "Automation",
        [AI_STEP_TYPE]: "AI"
    };

    private static readonly ICONS: Record<string, StepTypeIconName> = {
        [REVIEW_STEP_TYPE]: "group",
        [AUTOMATION_STEP_TYPE]: "bolt",
        [AI_STEP_TYPE]: "auto_awesome"
    };

    private static readonly KINDS: Record<string, StepKind> = {
        [REVIEW_STEP_TYPE]: "review",
        [AUTOMATION_STEP_TYPE]: "automation",
        [AI_STEP_TYPE]: "ai"
    };

    private constructor(
        private readonly type: string,
        private readonly title: string | null,
        private readonly listed: EditorStepType | null
    ) {}

    // `stepTypes`: the server's list, when the screen has it.
    static from(type: string, stepTypes: EditorStepType[] = []): StepType {
        const listed = stepTypes.find(item => item.type === type) ?? null;
        const title = listed ? listed.title : null;
        return new StepType(type, title, listed);
    }

    // For a screen with no step type list: the title the API sent with the step.
    static withTitle(type: string, title: string | null | undefined): StepType {
        return new StepType(type, title ?? null, null);
    }

    get label(): string {
        const known = StepType.UI_NAMES[this.type];
        if (known !== undefined) {
            return known;
        }
        return this.title ?? this.type;
    }

    get iconName(): StepTypeIconName {
        return StepType.ICONS[this.type] ?? "extension";
    }

    get kind(): StepKind {
        return StepType.KINDS[this.type] ?? "unknown";
    }

    /*
     * False only when `listStepTypes` lists the row as not available (teams are off for `review`,
     * R290). A missing row means the list did not load, which must not lock the People steps.
     */
    isAvailable(): boolean {
        return this.listed === null || this.listed.available;
    }

    /*
     * The AI editor exists only when the `ai` row is available and has a config schema (R275):
     * then `listAiModels` exists too (`research2-api.md` C).
     */
    isEditable(): boolean {
        return this.listed !== null && this.listed.available && this.listed.configSchema !== null;
    }

    /*
     * A step of a type the editor has no form for, an AI step while the AI editor does not exist
     * and a People step while teams are off are shown read-only and saved unchanged (R270, R275,
     * R309). Move and delete stay enabled (QBZ-47).
     */
    isReadOnly(): boolean {
        if (this.kind === "unknown") {
            return true;
        }
        if (this.kind === "review") {
            return !this.isAvailable();
        }
        return this.kind === "ai" && !this.isEditable();
    }
}
