import { expect } from "e2e";
import type { App, Locator, Screen } from "e2e";
import type { TestModel } from "../../../support/contentModel.ts";

/**
 * Opens the model's entry list, in the folder it showed last (Home at first), and waits for its
 * footer, which shows once the entries are loaded. A row menu opened before that can be closed
 * under the pointer by the list rendering again.
 */
export const openEntryList = async (app: App, screen: Screen, model: TestModel) => {
    await app.open(`/cms/content-entries/${model.modelId}`);
    // "Showing 2 out of 2 entries." or, for one, "... 1 entry.".
    await screen.getByText(/^Showing \d+ out of \d+ entr(y|ies)\.$/).waitFor();
};

const LIST_TIMEOUT = 90_000;
const PER_LOAD_TIMEOUT = 10_000;

/**
 * Opens the model's entry list and loads it again until all of `rows` show. Each load fetches the
 * list once. With OpenSearch (DDB+OS) an entry is listed only after it has been indexed, and entries
 * can be indexed in another order than they were written in. So waiting on one page can miss an
 * entry for good, and seeing the last one written doesn't mean the others are there.
 */
export const openEntryListShowing = async (
    app: App,
    screen: Screen,
    model: TestModel,
    rows: Locator[]
) => {
    const isShownAfterLoad = async () => {
        await app.open(`/cms/content-entries/${model.modelId}`);
        try {
            for (const row of rows) {
                await row.waitFor({ timeout: PER_LOAD_TIMEOUT });
            }
            return true;
        } catch {
            return false;
        }
    };
    await expect
        .poll(isShownAfterLoad, {
            timeout: LIST_TIMEOUT,
            intervals: [1_000],
            message: `the entry list of ${model.modelId} did not show every expected row`
        })
        .toBe(true);
};

/** The list row of the entry or folder titled `title`. Titles carry the run id, so one matches. */
export const entryRow = (screen: Screen, title: string): Locator => {
    return screen.getByRole("row", title, { exact: false });
};

/** How many times a row menu is opened before giving up. */
const MENU_OPEN_ATTEMPTS = 3;

/** An item of the open options menu, by the label it starts with. */
const menuItem = (screen: Screen, label: string): Locator => {
    const name = new RegExp(`^${label}\\b`);
    return screen.getByRole("menuitem", name);
};

/**
 * Opens the options menu that `trigger` opens and picks the item labelled `label`. Under load a
 * list can render again just after it loaded, and a menu opened in that moment closes again a few
 * milliseconds later. Waiting for the menu to show is not enough, because it shows before it
 * closes. So the menu is opened and the item tapped as one step, and both are tried again, up to
 * `MENU_OPEN_ATTEMPTS` times, while the item is gone.
 */
export const pickMenuItemFrom = async (screen: Screen, trigger: Locator, label: string) => {
    const item = menuItem(screen, label);
    for (let attempt = 1; ; attempt++) {
        if (!(await item.isVisible())) {
            await trigger.tap();
        }
        try {
            await item.tap({ timeout: 3_000 });
            return;
        } catch (error) {
            if (attempt === MENU_OPEN_ATTEMPTS) {
                throw error;
            }
        }
    }
};

/** Opens the options menu of the entry's row and picks the item labelled `label`. */
export const pickEntryRowMenuItem = async (screen: Screen, title: string, label: string) => {
    const button = entryRow(screen, title).getByTestId("table.row.pb.entry.menu-action");
    await pickMenuItemFrom(screen, button, label);
};

/**
 * Picks an item of the open options menu. Each item is named twice, by its icon and its text
 * ("Move Move"), so the name is matched from its start.
 */
export const pickMenuItem = async (screen: Screen, label: string) => {
    await menuItem(screen, label).tap();
};
