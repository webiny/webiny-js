import React from "react";
import { Button } from "@webiny/admin-ui";
import { EmptyState } from "@webiny/admin-ui";
import type { ExclusionsEmptyVm } from "~/admin/settings/model/list/ExclusionsEmptyVm.js";
import { EXCLUSIONS_CLEAR_SEARCH_LABEL } from "../exclusionsCopy.js";

export interface ExclusionsEmptyProps {
    empty: ExclusionsEmptyVm;
    onClearSearch(): void;
}

export const ExclusionsEmpty = ({ empty, onClearSearch }: ExclusionsEmptyProps) => {
    let actions: React.ReactNode = null;
    if (empty.showClearSearch) {
        actions = (
            <Button
                variant="secondary"
                text={EXCLUSIONS_CLEAR_SEARCH_LABEL}
                size="sm"
                onClick={() => onClearSearch()}
            />
        );
    }

    return (
        <div data-testid="exclusions-empty" className="flex flex-col items-center pt-xl">
            <EmptyState
                type="table"
                size="sm"
                title={empty.title}
                description={empty.text ?? undefined}
                actions={actions}
            />
        </div>
    );
};
