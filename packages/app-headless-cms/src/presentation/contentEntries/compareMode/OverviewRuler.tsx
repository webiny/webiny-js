import React from "react";
import { useEffect } from "react";
import { useRef } from "react";
import { useState } from "react";
import { useFeature } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { cn } from "@webiny/admin-ui";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { CompareModeFeature } from "./feature.js";
import { CHANGE_KIND_LABELS } from "./changes/ChangeKindTag.js";

const TICK_CLASSES: Record<EntryDiffKind, string> = {
    changed: "bg-warning",
    added: "bg-success",
    removed: "bg-destructive",
    moved: "bg-neutral-strong"
};

/** Where a change is in the scrolling content, from 0 (the top) to 1 (the bottom). */
interface ITick {
    id: string;
    top: number;
}

interface IView {
    ticks: ITick[];
    /** The part of the content in view, from 0 to 1. */
    viewTop: number;
    viewHeight: number;
}

/**
 * The element a change is shown at, inside the scrolling content: its field, or the card it is in
 * when the card is closed. A card lists all of its changes, so the last match is the deepest.
 */
export const changeElement = (scroller: HTMLElement, changeId: string): HTMLElement | null => {
    const elements = scroller.querySelectorAll<HTMLElement>(
        `[data-compare-change-ids~="${CSS.escape(changeId)}"]`
    );
    return elements.length > 0 ? elements[elements.length - 1] : null;
};

/** Measures where each change is, and follows the scroll position and size of the content. */
const useView = (scroller: HTMLElement | null, changeIds: string[]): IView => {
    const [view, setView] = useState<IView>({ ticks: [], viewTop: 0, viewHeight: 1 });
    const key = changeIds.join(" ");

    useEffect(() => {
        if (!scroller) {
            return;
        }
        let frame = 0;
        const measure = () => {
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => {
                const height = scroller.scrollHeight || 1;
                const base = scroller.getBoundingClientRect().top - scroller.scrollTop;
                const ticks: ITick[] = [];
                for (const id of changeIds) {
                    const element = changeElement(scroller, id);
                    if (element) {
                        const top = element.getBoundingClientRect().top - base;
                        ticks.push({ id, top: top / height });
                    }
                }
                setView({
                    ticks,
                    viewTop: scroller.scrollTop / height,
                    viewHeight: scroller.clientHeight / height
                });
            });
        };
        measure();
        scroller.addEventListener("scroll", measure, { passive: true });
        const resize = new ResizeObserver(measure);
        resize.observe(scroller);
        if (scroller.firstElementChild) {
            resize.observe(scroller.firstElementChild);
        }
        return () => {
            cancelAnimationFrame(frame);
            scroller.removeEventListener("scroll", measure);
            resize.disconnect();
        };
    }, [scroller, key]);

    return view;
};

/**
 * A strip beside the compare view with a tick for every change, in the colour of its kind, and
 * a box around the part in view. It takes the place of the scrollbar. A click on a tick goes to
 * the change. Pressing anywhere else in the strip scrolls there, and dragging keeps scrolling.
 */
export const OverviewRuler = createReactiveComponent(
    ({ scroller }: { scroller: HTMLElement | null }) => {
        const { presenter } = useFeature(CompareModeFeature);
        const { vm } = presenter;
        const view = useView(
            scroller,
            vm.changes.map(change => change.id)
        );
        const changes = new Map(vm.changes.map(change => [change.id, change]));

        // While dragging: where the pointer holds the box, from its top, as a part of the strip.
        const grab = useRef<number | null>(null);

        const pointerAt = (event: React.PointerEvent<HTMLDivElement>) => {
            const rect = event.currentTarget.getBoundingClientRect();
            return (event.clientY - rect.top) / rect.height;
        };

        const scrollTo = (event: React.PointerEvent<HTMLDivElement>) => {
            if (!scroller || grab.current === null) {
                return;
            }
            scroller.scrollTop = (pointerAt(event) - grab.current) * scroller.scrollHeight;
        };

        const startDrag = (event: React.PointerEvent<HTMLDivElement>) => {
            if (event.button !== 0) {
                return;
            }
            const at = pointerAt(event);
            const inBox = at >= view.viewTop && at <= view.viewTop + view.viewHeight;
            // The box keeps its place under the pointer. Pressed outside it, it centres there.
            grab.current = inBox ? at - view.viewTop : Math.min(view.viewHeight, 1) / 2;
            event.currentTarget.setPointerCapture(event.pointerId);
            scrollTo(event);
        };

        const endDrag = () => {
            grab.current = null;
        };

        return (
            <div
                className={
                    "relative w-[16px] shrink-0 cursor-pointer touch-none select-none border-l-sm border-neutral-dimmed bg-neutral-base"
                }
                onPointerDown={startDrag}
                onPointerMove={scrollTo}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                data-testid={"cms.compare.ruler"}
            >
                <div
                    aria-hidden={true}
                    className={
                        "absolute inset-x-[2px] rounded-xs border-sm border-neutral-strong bg-neutral-dark-a5"
                    }
                    style={{
                        top: `${view.viewTop * 100}%`,
                        height: `${Math.min(view.viewHeight, 1) * 100}%`
                    }}
                />
                {view.ticks.map(tick => {
                    const change = changes.get(tick.id);
                    if (!change) {
                        return null;
                    }
                    const label = `${CHANGE_KIND_LABELS[change.kind]}: ${[...change.trail, change.label].join(" / ")}`;
                    return (
                        <button
                            key={tick.id}
                            type={"button"}
                            title={label}
                            aria-label={label}
                            className={cn(
                                "absolute left-[4px] h-[3px] w-[8px] rounded-full",
                                TICK_CLASSES[change.kind]
                            )}
                            style={{ top: `${tick.top * 100}%` }}
                            // A press on a tick goes to the change; it does not start a drag.
                            onPointerDown={event => event.stopPropagation()}
                            onClick={event => {
                                event.stopPropagation();
                                presenter.goTo(tick.id);
                            }}
                        />
                    );
                })}
            </div>
        );
    }
);
