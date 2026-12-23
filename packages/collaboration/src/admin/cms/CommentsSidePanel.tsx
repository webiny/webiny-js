import React from "react";
import { useEffect } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { useContentEntryFormPresenter } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useSidebarPanel } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { ContentEntryEditorConfig } from "@webiny/app-headless-cms/exports/admin/cms/entry/editor.js";
import { useCommentsPresenter } from "~/admin/presentation/comments/useComments.js";
import { CommentsPanel } from "~/admin/presentation/comments/components/CommentsPanel.js";
import { CommentsPanelActions } from "~/admin/presentation/comments/components/CommentsPanel.js";
import { collectItemLocators } from "~/admin/cms/listItemLocators.js";
import { buildLocatorLabel } from "~/admin/cms/fieldLabels.js";
import { areCommentsEnabled } from "~/shared/areCommentsEnabled.js";

const { Sidebar } = ContentEntryEditorConfig;

/**
 * The comments panel's body, in the entry editor's sidebar. A model without comments has no panel.
 * A new entry has nothing to comment on yet, so its rail button is disabled until the first save.
 * The rail shows the unresolved comments' count.
 *
 * The comments presenter keeps its own open state, which a field's comment button sets. The two
 * follow each other: a field opening the comments opens the panel, and closing the panel closes
 * the comments.
 */
export const CommentsSidePanel = createReactiveComponent(() => {
    const formPresenter = useContentEntryFormPresenter();
    const presenter = useCommentsPresenter();
    const vm = formPresenter.vm;

    const commentsEnabled = !!vm.model && areCommentsEnabled(vm.model);
    const available = commentsEnabled && !vm.isNewEntry && !!vm.entry?.entryId;
    const panel = useSidebarPanel({
        hidden: !commentsEnabled,
        disabled: commentsEnabled && !available ? "Save the entry to add comments" : null,
        badge: presenter.vm.unresolvedCount
    });

    useEffect(() => {
        if (presenter.vm.isOpen && !panel.isOpen) {
            panel.open();
        }
    }, [presenter.vm.isOpen]);

    useEffect(() => {
        if (panel.isOpen && !presenter.vm.isOpen) {
            presenter.openPanel();
        } else if (!panel.isOpen && presenter.vm.isOpen) {
            presenter.closePanel();
        }
    }, [panel.isOpen]);

    if (!available) {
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
        <>
            <Sidebar.PanelActions>
                <CommentsPanelActions presenter={presenter} />
            </Sidebar.PanelActions>
            <CommentsPanel
                presenter={presenter}
                onJumpToField={locator => vm.form?.focusField(locator)}
                resolveLabel={resolveLabel}
            />
        </>
    );
});
