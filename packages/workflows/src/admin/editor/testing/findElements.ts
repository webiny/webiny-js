import React from "react";

interface TreeProps {
    children?: React.ReactNode;
}

export function findElements<TProps>(
    node: React.ReactNode,
    type: React.JSXElementConstructor<TProps>
): React.ReactElement<TProps>[];
export function findElements(node: React.ReactNode, type: string): React.ReactElement<TreeProps>[];
export function findElements(node: React.ReactNode, type: unknown): React.ReactElement<unknown>[] {
    const found: React.ReactElement<unknown>[] = [];
    const visit = (current: React.ReactNode) => {
        React.Children.forEach(current, child => {
            if (!React.isValidElement<TreeProps>(child)) {
                return;
            }
            if (child.type === type) {
                found.push(child);
            }
            visit(child.props.children);
        });
    };
    visit(node);
    return found;
}
