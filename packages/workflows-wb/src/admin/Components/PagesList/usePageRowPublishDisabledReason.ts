import { useEffect } from "react";
import { useFeature } from "@webiny/app";
import { usePage } from "@webiny/app-website-builder/presentation/pages/PageList/hooks/usePage.js";
import { BoundWorkflowFeature } from "@webiny/workflows/admin/review/presentation/boundWorkflow/feature.js";
import { ListPublishGate } from "@webiny/workflows/admin/review/presentation/listActions/ListPublishGate.js";
import { WB_PAGE_NAMESPACE } from "~/shared/WB_PAGE_NAMESPACE.js";
import { WbListPublishRow } from "~/admin/Components/PagesList/WbListPublishRow.js";

export const usePageRowPublishDisabledReason = (): string | null => {
    const { page } = usePage();
    const { presenter } = useFeature(BoundWorkflowFeature);

    useEffect(() => {
        void presenter.load(WB_PAGE_NAMESPACE);
    }, [presenter]);

    const row = WbListPublishRow.fromPage(page);

    return ListPublishGate.forRow({
        workflowStatus: presenter.vm.status,
        reviewState: row.reviewState,
        isUnpublished: row.isUnpublished
    });
};
