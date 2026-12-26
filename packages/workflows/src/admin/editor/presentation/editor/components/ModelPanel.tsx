import React from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { Alert } from "@webiny/admin-ui";
import { SegmentedControl } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { Icon } from "@webiny/admin-ui";
import { List } from "@webiny/admin-ui";
import { Input } from "@webiny/admin-ui";
import { Skeleton } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import { ReactComponent as SearchIcon } from "@webiny/icons/search.svg";
import type { ModelWorkflowFilter } from "~/admin/editor/presentation/modelPanel/abstractions.js";
import { ModelRow } from "~/admin/editor/presentation/editor/components/ModelRow.js";
import { ModelPanelPresenterFeature } from "~/admin/editor/presentation/modelPanel/feature.js";

export interface ModelPanelProps {
    renderIcon(modelId: string): React.ReactNode;
    onSelect(modelId: string): void;
    onCreateWorkflow(modelId: string): void;
    onDeleteWorkflow(modelId: string): void;
}

const FILTER_ITEMS = [
    { value: "all", label: "All" },
    { value: "with", label: "With" },
    { value: "without", label: "Without" }
];

const SKELETON_ROWS = [0, 1, 2, 3];

export const ModelPanel = createReactiveComponent(function ModelPanel(props: ModelPanelProps) {
    const { presenter } = useFeature(ModelPanelPresenterFeature);
    const panel = presenter.vm;

    let searchInput: React.ReactNode = null;
    if (panel.showSearch) {
        searchInput = (
            <Input
                value={panel.search}
                onChange={search => presenter.setSearch(search)}
                placeholder="Search models"
                startIcon={<Icon icon={<SearchIcon />} label={""} size={"sm"} />}
            />
        );
    }

    let filterControl: React.ReactNode = null;
    if (panel.showFilter) {
        filterControl = (
            <SegmentedControl
                label="Workflow"
                items={FILTER_ITEMS}
                value={panel.filter}
                onChange={value => presenter.setWorkflowFilter(value as ModelWorkflowFilter)}
                fullWidth
            />
        );
    }

    let list: React.ReactNode = null;
    if (panel.loading) {
        list = (
            <div data-testid="model-panel-loading" className="flex flex-col gap-sm pr-md pl-lg">
                {SKELETON_ROWS.map(row => (
                    <Skeleton key={row} type="text" />
                ))}
            </div>
        );
    } else if (panel.emptyText !== null) {
        list = (
            <Text as="div" size="sm" className="pr-md pl-lg">
                {panel.emptyText}
            </Text>
        );
    } else {
        list = (
            <List>
                {panel.rows.map(row => (
                    <ModelRow
                        key={row.modelId}
                        row={row}
                        icon={props.renderIcon(row.modelId)}
                        onSelect={props.onSelect}
                        onCreateWorkflow={props.onCreateWorkflow}
                        onDeleteWorkflow={props.onDeleteWorkflow}
                    />
                ))}
            </List>
        );
    }

    let error: React.ReactNode = null;
    if (panel.error !== null) {
        error = (
            <Alert
                type="danger"
                variant="subtle"
                actions={<Alert.Action text="Try again" onClick={() => presenter.retry()} />}
            >
                {panel.error}
            </Alert>
        );
    }

    let loadMore: React.ReactNode = null;
    if (panel.hasMore && !panel.loading) {
        loadMore = (
            <Button
                variant="tertiary"
                size="sm"
                text="Load more"
                disabled={panel.loadingMore}
                onClick={() => presenter.loadMore()}
            />
        );
    }

    let footer: React.ReactNode = null;
    if (error !== null || loadMore !== null) {
        footer = (
            <div data-role="model-panel-footer" className="flex flex-col gap-sm py-md pr-md pl-lg">
                {error}
                {loadMore}
            </div>
        );
    }

    return (
        <div data-testid="model-panel" className="flex flex-col">
            <div
                data-role="model-panel-controls"
                className="flex flex-col gap-sm pt-md pr-md pb-sm pl-lg"
            >
                <Text as="div" size="sm">
                    {panel.label}
                </Text>
                {searchInput}
                {filterControl}
            </div>
            {list}
            {footer}
        </div>
    );
});
