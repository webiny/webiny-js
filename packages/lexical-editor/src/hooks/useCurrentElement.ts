import type { RangeSelection } from "lexical";
import { $isRootOrShadowRoot } from "lexical";
import { $findMatchingParent } from "lexical";
import { useDeriveValueFromSelection } from "~/hooks/useCurrentSelection.js";

export function useCurrentElement() {
    return useDeriveValueFromSelection(({ rangeSelection }) => {
        if (!rangeSelection) {
            return { element: null };
        }

        return { element: getNodeFromSelection(rangeSelection) };
    });
}

export function getNodeFromSelection(selection: RangeSelection) {
    const anchorNode = selection.anchor.getNode();

    const element =
        anchorNode.getKey() === "root"
            ? anchorNode
            : $findMatchingParent(anchorNode, e => {
                  const parent = e.getParent();
                  return parent !== null && $isRootOrShadowRoot(parent);
              });

    return element || anchorNode.getTopLevelElementOrThrow();
}
