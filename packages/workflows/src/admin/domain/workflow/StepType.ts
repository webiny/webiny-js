import { AI_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { AUTOMATION_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";
import type { EditorStepType } from "~/admin/editor/domain/types.js";

export type StepTypeIconName = "group" | "bolt" | "auto_awesome" | "extension";

export type StepKind = "review" | "automation" | "ai" | "unknown";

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

    static from(type: string, stepTypes: EditorStepType[] = []): StepType {
        const listed = stepTypes.find(item => item.type === type) ?? null;
        const title = listed ? listed.title : null;
        return new StepType(type, title, listed);
    }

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

    isAvailable(): boolean {
        return this.listed === null || this.listed.available;
    }

    isEditable(): boolean {
        return this.listed !== null && this.listed.available && this.listed.configSchema !== null;
    }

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
