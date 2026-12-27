"use client";
import React from "react";

interface ComponentErrorBoundaryProps {
    /** The component this wraps, for the message — a name is the only thing that makes it actionable. */
    componentName: string;
    children: React.ReactNode;
}

interface ComponentErrorBoundaryState {
    failed: boolean;
}

/**
 * Keeps one throwing component from costing the whole page.
 *
 * Without it, a component that throws unmounts everything around it, so a visitor loses every section
 * of the page instead of one. A page missing one section is a degraded page and legible as such; it is
 * worth having whatever bug is upstream, because the next faulty component won't announce itself.
 *
 * React applies error boundaries in the browser, not while rendering on the server, so this covers the
 * live page and the editor preview.
 *
 * Renders nothing in place of the failure rather than a visible error: this runs on a live site, and a
 * visitor is not the audience for a stack trace. The reason goes to the console, where the operator
 * looking at a missing section will find it.
 */
export class ComponentErrorBoundary extends React.Component<
    ComponentErrorBoundaryProps,
    ComponentErrorBoundaryState
> {
    constructor(props: ComponentErrorBoundaryProps) {
        super(props);
        this.state = { failed: false };
    }

    static getDerivedStateFromError(): ComponentErrorBoundaryState {
        return { failed: true };
    }

    override componentDidCatch(error: Error) {
        // Named, because "a section is missing" is not something anyone can act on by itself.
        console.error(
            `[WebsiteBuilder] Component "${this.props.componentName}" failed to render and was skipped:`,
            error
        );
    }

    override render() {
        if (this.state.failed) {
            return null;
        }
        return this.props.children;
    }
}
