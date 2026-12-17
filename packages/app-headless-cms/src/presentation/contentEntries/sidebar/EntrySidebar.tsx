import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import { CollapsibleSidePanelHeader } from "@webiny/admin-ui";
import { Separator } from "@webiny/admin-ui";
import { useContentEntryEditorConfig } from "~/admin/config/contentEntries/index.js";
import type { SidebarPanelConfig } from "~/admin/config/contentEntries/editor/Sidebar/SidebarPanel.js";
import type { EntrySidebarPresenter } from "./abstractions.js";
import { useEntrySidebar } from "./useEntrySidebar.js";
import { SidebarPanelContext } from "./SidebarPanelContext.js";
import { RailButton } from "./RailButton.js";

/** The column's width: what the activity and comments panels were designed at. */
const COLUMN_WIDTH = 384;

/** A panel in the column keeps at least this height, so its header and some of its body show. */
const MIN_PANEL_HEIGHT = 120;

interface PanelSectionProps {
    config: SidebarPanelConfig;
    state: EntrySidebarPresenter.PanelViewModel | undefined;
    shown: boolean;
    onCollapse: () => void;
    sectionRef: (element: HTMLDivElement | null) => void;
}

/**
 * One panel in the column. Its body is always mounted, shown or not, so it keeps its state and
 * reports its badge while closed.
 */
const PanelSection = ({ config, state, shown, onCollapse, sectionRef }: PanelSectionProps) => {
    const [actionsSlot, setActionsSlot] = useState<HTMLElement | null>(null);

    return (
        <div
            ref={sectionRef}
            data-sidebar-panel={config.name}
            className={cn("flex min-h-0 flex-col overflow-hidden", !shown && "hidden")}
            style={{ flex: `${state?.weight ?? 1} 1 0px`, minHeight: MIN_PANEL_HEIGHT }}
        >
            {config.header ? (
                <div className={"shrink-0 p-sm pb-0"}>
                    <CollapsibleSidePanelHeader
                        label={config.label}
                        side={"right"}
                        icon={config.icon}
                        onCollapse={onCollapse}
                        collapseLabel={`Close ${config.label}`}
                        actions={
                            <span ref={setActionsSlot} className={"flex items-center gap-xs"} />
                        }
                        className={"px-sm"}
                    />
                </div>
            ) : null}
            <div className={"relative min-h-0 flex-1"}>
                <SidebarPanelContext.Provider
                    value={{ name: config.name, actionsSlot: config.header ? actionsSlot : null }}
                >
                    {config.element}
                </SidebarPanelContext.Provider>
            </div>
        </div>
    );
};

interface ResizeHandleProps {
    above: string;
    below: string;
    sections: Map<string, HTMLDivElement>;
    weights: Record<string, number>;
    onResize: (weights: Record<string, number>) => void;
}

/** The bar between two open panels. Dragging it moves height from one to the other. */
const ResizeHandle = ({ above, below, sections, weights, onResize }: ResizeHandleProps) => {
    const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        const top = sections.get(above);
        const bottom = sections.get(below);
        if (!top || !bottom) {
            return;
        }
        event.preventDefault();
        const handle = event.currentTarget;
        handle.setPointerCapture(event.pointerId);
        const startY = event.clientY;
        const topHeight = top.offsetHeight;
        const height = topHeight + bottom.offsetHeight;
        const weight = (weights[above] ?? 1) + (weights[below] ?? 1);

        const onMove = (move: PointerEvent) => {
            const maxTop = height - MIN_PANEL_HEIGHT;
            const nextTop = Math.min(
                maxTop,
                Math.max(MIN_PANEL_HEIGHT, topHeight + move.clientY - startY)
            );
            const topWeight = (weight * nextTop) / height;
            onResize({ [above]: topWeight, [below]: weight - topWeight });
        };
        const onUp = () => {
            handle.removeEventListener("pointermove", onMove);
            handle.removeEventListener("pointerup", onUp);
            handle.removeEventListener("pointercancel", onUp);
        };
        handle.addEventListener("pointermove", onMove);
        handle.addEventListener("pointerup", onUp);
        handle.addEventListener("pointercancel", onUp);
    };

    return (
        <div
            role={"separator"}
            aria-orientation={"horizontal"}
            aria-label={"Resize panels"}
            onPointerDown={onPointerDown}
            className={cn(
                "flex h-[8px] shrink-0 cursor-row-resize touch-none items-center justify-center",
                "bg-neutral-dimmed hover:bg-neutral-muted"
            )}
        >
            <span className={"h-[2px] w-[28px] rounded-full bg-neutral-strong opacity-40"} />
        </div>
    );
};

/**
 * The entry editor's sidebar, on the right of the form: one rail with a button for every panel,
 * and a column with the open panels stacked in rail order.
 *
 * The rail has the `Sidebar.Button`s at the top, above a line: they open something with a place of
 * its own, like the preview, and the panels do not change them. The `top` panels follow, and the
 * `bottom` panels sit at the bottom.
 */
export const EntrySidebar = createReactiveComponent(() => {
    const { sidebarPanels, sidebarButtons } = useContentEntryEditorConfig();
    const sidebar = useEntrySidebar();
    const sections = useRef(new Map<string, HTMLDivElement>()).current;

    const definitionsKey = sidebarPanels
        .map(panel => `${panel.name}:${panel.group}:${panel.defaultOpen}`)
        .join(",");
    useEffect(() => {
        sidebar.define(
            sidebarPanels.map(panel => ({
                name: panel.name,
                group: panel.group,
                defaultOpen: panel.defaultOpen
            }))
        );
    }, [definitionsKey]);

    const { vm } = sidebar;
    const states = new Map(vm.panels.map(panel => [panel.name, panel]));
    const weights: Record<string, number> = {};
    vm.panels.forEach(panel => {
        weights[panel.name] = panel.weight;
    });
    // In rail order: the top group first, then the bottom one.
    const ordered = [
        ...sidebarPanels.filter(panel => panel.group !== "bottom"),
        ...sidebarPanels.filter(panel => panel.group === "bottom")
    ];
    const shown = ordered.filter(panel => vm.shown.includes(panel.name)).map(panel => panel.name);
    const open = shown.length > 0;
    /*
     * The column slides closed, so while it does, it keeps showing the panels it had. They stay
     * in the closed column, out of sight, until a panel opens again.
     */
    const lastShown = useRef<string[]>([]);
    if (open) {
        lastShown.current = shown;
    }
    const displayed = open ? shown : lastShown.current;

    const column: React.ReactNode[] = [];
    ordered.forEach(panel => {
        const index = displayed.indexOf(panel.name);
        if (index > 0) {
            column.push(
                <ResizeHandle
                    key={`handle:${panel.name}`}
                    above={displayed[index - 1]}
                    below={panel.name}
                    sections={sections}
                    weights={weights}
                    onResize={next => sidebar.resize(next)}
                />
            );
        }
        column.push(
            <PanelSection
                key={panel.name}
                config={panel}
                state={states.get(panel.name)}
                shown={index >= 0}
                onCollapse={() => sidebar.close(panel.name)}
                sectionRef={element => {
                    if (element) {
                        sections.set(panel.name, element);
                    } else {
                        sections.delete(panel.name);
                    }
                }}
            />
        );
    });

    const railButton = (panel: SidebarPanelConfig) => {
        const state = states.get(panel.name);
        if (state?.hidden) {
            return null;
        }
        return (
            <RailButton
                key={panel.name}
                icon={panel.icon}
                label={panel.label}
                active={state?.open && shown.includes(panel.name)}
                badge={state?.badge}
                onClick={() => sidebar.toggle(panel.name)}
            />
        );
    };

    return (
        <div data-role={"entry-sidebar"} className={"flex h-full flex-none"}>
            {/*
             * The column slides open and closed like a collapsible side panel. Its content keeps
             * the full width, so it does not reflow while the column moves.
             */}
            <div
                className={
                    "h-full overflow-hidden transition-[width] duration-200 ease-in-out motion-reduce:transition-none"
                }
                style={{ width: open ? COLUMN_WIDTH : 0 }}
                aria-hidden={!open}
                inert={!open}
            >
                <div
                    className={
                        "flex h-full flex-col border-l-sm border-neutral-dimmed bg-neutral-base"
                    }
                    style={{ width: COLUMN_WIDTH }}
                >
                    {column}
                </div>
            </div>
            <div
                className={cn(
                    "flex h-full w-[45px] flex-none flex-col items-center gap-xs pt-sm pb-sm",
                    "border-l-sm border-neutral-dimmed bg-neutral-base"
                )}
            >
                {/*
                 * The buttons and their line show only when a button renders. The line is 42px from
                 * the top, where the panel headers beside the rail draw their rule, as
                 * `SidePanelRail` does. A rail button is 32px high, so the buttons reach 4px past
                 * their row at the top and bottom, and one button keeps the 24px row of a rail.
                 */}
                <div
                    className={cn(
                        "flex flex-col items-center self-stretch",
                        "[&:not(:has(button))]:hidden"
                    )}
                >
                    <div className={"-my-xs flex flex-col items-center gap-xs"}>
                        {sidebarButtons.map(button => (
                            <React.Fragment key={button.name}>{button.element}</React.Fragment>
                        ))}
                    </div>
                    <div className={"mt-sm-plus mb-sm-extra self-stretch px-sm pb-px"}>
                        <Separator />
                    </div>
                </div>
                {ordered.filter(panel => panel.group !== "bottom").map(railButton)}
                <div className={"flex-1"} />
                {ordered.filter(panel => panel.group === "bottom").map(railButton)}
            </div>
        </div>
    );
});
