import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { Accordion } from "@webiny/admin-ui";
import { Alert } from "@webiny/admin-ui";
import { Button } from "@webiny/admin-ui";
import { ButtonGroup } from "@webiny/admin-ui";
import { IconButton } from "@webiny/admin-ui";
import { Tag } from "@webiny/admin-ui";
import { Text } from "@webiny/admin-ui";
import type { SortablePresenter } from "@webiny/app-admin/presentation/sortable/index.js";
import { ReactComponent as AddIcon } from "@webiny/icons/add.svg";
import { ReactComponent as ArrowDownwardIcon } from "@webiny/icons/arrow_downward.svg";
import { ReactComponent as ArrowUpwardIcon } from "@webiny/icons/arrow_upward.svg";
import { ReactComponent as DeleteIcon } from "@webiny/icons/delete.svg";
import { ReactComponent as DragIndicatorIcon } from "@webiny/icons/drag_indicator.svg";
import { ReactComponent as EditIcon } from "@webiny/icons/edit.svg";
import { ReactComponent as ErrorOutlineIcon } from "@webiny/icons/error_outline.svg";
import { ReactComponent as WarningAmberIcon } from "@webiny/icons/warning_amber.svg";
import type { StepCardVm } from "~/admin/editor/presentation/editor/abstractions.js";
import { StepType } from "~/admin/domain/workflow/StepType.js";
import { StepTypeIcon } from "./StepTypeIcon.js";
import { StepDropIndicator } from "./StepDropIndicator.js";

export interface StepCardProps {
    step: StepCardVm;
    index: number;
    total: number;
    sortable: SortablePresenter.ItemProps;
    disabled?: boolean;
    onEdit(stepId: string): void;
    onAddAfter(index: number): void;
    onMove(from: number, to: number): void;
    onDelete(stepId: string): void;
}

export const StepCard = (props: StepCardProps) => {
    const { step, index, sortable } = props;
    const disabled = props.disabled === true;

    let readOnlyTag: React.ReactNode = null;
    if (step.readOnly) {
        readOnlyTag = <Tag variant="neutral-light" content="Read-only" />;
    }

    const hasErrorLine = step.warnings.some(line => line.severity === "error");
    const warningCount = step.warnings.filter(line => line.severity === "warning").length;
    let problemTag: React.ReactNode = null;
    if (step.error !== null || hasErrorLine) {
        problemTag = <Tag variant="destructive" content="Error" />;
    } else if (warningCount > 0) {
        const warningText = warningCount === 1 ? "1 warning" : `${warningCount} warnings`;
        problemTag = (
            <Tag variant="warning-light" icon={<WarningAmberIcon />} content={warningText} />
        );
    }

    const title = (
        <span data-role="step-title-row" className="flex items-center gap-xs min-w-0">
            <span data-role="step-number" className="flex shrink-0">
                <Tag variant="neutral-base-outline" content={String(step.number)} />
            </span>
            <span className="truncate">{step.title}</span>
            <Tag
                variant="neutral-base-outline"
                icon={<StepTypeIcon name={StepType.from(step.type).iconName} />}
                content={step.typeLabel}
            />
            {readOnlyTag}
            {problemTag}
        </span>
    );

    const actions = (
        <span className="flex items-center" onKeyDown={event => event.stopPropagation()}>
            <ButtonGroup variant="ghost" kind="icon" size="sm" label={`Actions for ${step.title}`}>
                <Accordion.Item.Action
                    aria-label={`Move ${step.title} up`}
                    data-role="move-up"
                    icon={<ArrowUpwardIcon />}
                    disabled={disabled || !step.canMoveUp}
                    onClick={() => props.onMove(index, index - 1)}
                />
                <Accordion.Item.Action
                    aria-label={`Move ${step.title} down`}
                    data-role="move-down"
                    icon={<ArrowDownwardIcon />}
                    disabled={disabled || !step.canMoveDown}
                    onClick={() => props.onMove(index, index + 1)}
                />
                <Accordion.Item.Action
                    aria-label={`Delete ${step.title}`}
                    icon={<DeleteIcon />}
                    disabled={disabled}
                    onClick={() => props.onDelete(step.id)}
                />
            </ButtonGroup>
        </span>
    );

    const lines: React.ReactNode[] = step.warnings.map((line, lineIndex) => {
        const isError = line.severity === "error";
        return (
            <Alert
                key={`${lineIndex}:${line.text}`}
                data-severity={line.severity}
                type={isError ? "danger" : "warning"}
                icon={isError ? undefined : <ErrorOutlineIcon />}
                variant="subtle"
                size="sm"
            >
                {line.text}
            </Alert>
        );
    });
    if (step.error !== null) {
        const strip = (
            <Alert key="step-error" type="danger" variant="subtle" size="sm">
                {step.error}
            </Alert>
        );
        lines.splice(Math.min(step.errorIndex, lines.length), 0, strip);
    }

    const hasProblem = step.error !== null || step.warnings.length > 0;
    const problemKey = JSON.stringify([step.error, step.warnings.map(line => line.text)]);
    const [open, setOpen] = useState(hasProblem);
    const problemKeyRef = useRef(problemKey);
    useEffect(() => {
        if (hasProblem && problemKey !== problemKeyRef.current) {
            setOpen(true);
        }
        problemKeyRef.current = problemKey;
    }, [hasProblem, problemKey]);

    let descriptionText: React.ReactNode = null;
    if (step.description !== null) {
        descriptionText = (
            <Text as="div" size="md">
                {step.description}
            </Text>
        );
    }
    const detailRows = step.details.map(row => (
        <div key={row.label} data-role="step-detail-row" className="flex gap-md">
            <Text as="span" size="sm" className="w-28 shrink-0 text-neutral-strong">
                {row.label}
            </Text>
            <Text as="span" size="sm" className="min-w-0">
                {row.value}
            </Text>
        </div>
    ));
    let detailGrid: React.ReactNode = null;
    if (detailRows.length > 0) {
        detailGrid = <div className="grid gap-y-xs">{detailRows}</div>;
    }

    let dropIndicator: React.ReactNode = null;
    if (sortable.closestEdge !== null) {
        dropIndicator = <StepDropIndicator edge={sortable.closestEdge} />;
    }
    let rowClassName = "relative flex items-start gap-sm";
    if (sortable.isDragging) {
        rowClassName = `${rowClassName} opacity-40`;
    }

    return (
        <div
            ref={sortable.ref}
            data-sortable-item=""
            data-step-id={step.id}
            data-testid={`step-card-${step.id}`}
            data-dragging={sortable.isDragging ? "true" : undefined}
            className={rowClassName}
        >
            {dropIndicator}
            <div data-role="drag-handle" className="flex shrink-0 pt-md-extra">
                <span ref={sortable.handleRef} className="flex">
                    <IconButton
                        aria-label={`Drag to reorder ${step.title} (step ${step.number} of ${props.total})`}
                        variant="ghost"
                        size="sm"
                        icon={<DragIndicatorIcon />}
                    />
                </span>
            </div>
            <div className="min-w-0 grow">
                <Accordion.Item
                    title={title}
                    colorMark={step.color}
                    actions={actions}
                    open={open}
                    onOpenChange={setOpen}
                >
                    <div data-role="step-details" className="flex flex-col gap-sm">
                        {descriptionText}
                        {detailGrid}
                        {lines}
                        <div className="flex">
                            <Button
                                variant="secondary"
                                size="sm"
                                text="Edit step"
                                icon={<EditIcon />}
                                onClick={() => props.onEdit(step.id)}
                            />
                        </div>
                    </div>
                </Accordion.Item>
            </div>
            <div data-role="add-after" className="shrink-0 pt-md-extra">
                <IconButton
                    aria-label={`Add a step after ${step.title}`}
                    variant="ghost"
                    size="sm"
                    icon={<AddIcon />}
                    disabled={disabled}
                    onClick={() => props.onAddAfter(index)}
                />
            </div>
        </div>
    );
};
