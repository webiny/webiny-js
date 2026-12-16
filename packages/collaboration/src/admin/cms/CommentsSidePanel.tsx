import React from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { CollapsibleSidePanel } from "@webiny/admin-ui";
import { ReactComponent as CommentIcon } from "@webiny/icons/comment.svg";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/presentation/contentEntries/form/useContentEntryFormPresenter.js";
import { useCommentsPresenter } from "~/admin/presentation/comments/useComments.js";
import { CommentsPanel } from "~/admin/presentation/comments/components/CommentsPanel.js";
import { collectItemLocators } from "~/admin/cms/listItemLocators.js";
import { buildLocatorLabel } from "~/admin/cms/fieldLabels.js";
import { areCommentsEnabled } from "~/shared/areCommentsEnabled.js";

/** The activity panel's width, so the two read as one pair. */
const WIDTH = 384;

/**
 * The comments panel, on the right of the entry editor. It collapses to a rail like the editor's
 * other panels. A saved entry of a model with comments has it; a new entry has nothing to comment on.
 */
export const CommentsSidePanel = createReactiveComponent(() => {
    const formPresenter = useContentEntryFormPresenter();
    const presenter = useCommentsPresenter();
    const vm = formPresenter.vm;

    const commentsEnabled = !!vm.model && areCommentsEnabled(vm.model);
    if (!commentsEnabled || vm.isNewEntry || !vm.entry?.entryId) {
        return null;
    }

    // Id-based locators (list-nested fields) carry alphanumeric `_id` segments that
    // `buildLocatorLabel` can't resolve against the model, so prefer the label precomputed
    // during the form-VM walk; non-list locators fall back to the model-driven breadcrumb.
    const itemLocatorMaps = collectItemLocators(vm.form);
    const modelFields = vm.model.fields || [];
    const resolveLabel = (locator: string) => {
        return itemLocatorMaps.byLocator.get(locator) ?? buildLocatorLabel(modelFields, locator);
    };

    return (
        <CollapsibleSidePanel
            open={presenter.vm.isOpen}
            label={"Comments"}
            side={"right"}
            icon={<CommentIcon />}
            width={WIDTH}
            bordered={true}
            onExpand={() => presenter.openPanel()}
            className={"h-full bg-neutral-base"}
        >
            <CommentsPanel
                presenter={presenter}
                onJumpToField={locator => vm.form?.focusField(locator)}
                resolveLabel={resolveLabel}
            />
        </CollapsibleSidePanel>
    );
});
