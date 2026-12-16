import type { EditorActor } from "~/admin/editor/domain/types.js";

export interface AppliesToParams {
    modelName: string;
    appLabel: string;
    createdBy: EditorActor | null;
    createdOn: string | null;
}

export class AppliesToLabel {
    private static readonly DATE_FORMAT = new Intl.DateTimeFormat("de-DE", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
    });

    public static format(params: AppliesToParams): string {
        const applies = `Applies to ${params.modelName} (${params.appLabel})`;
        if (params.createdBy === null || params.createdOn === null) {
            return applies;
        }
        const created = new Date(params.createdOn);
        if (Number.isNaN(created.getTime())) {
            return applies;
        }
        return `${applies} · Created by ${params.createdBy.displayName} on ${AppliesToLabel.DATE_FORMAT.format(created)}`;
    }
}
