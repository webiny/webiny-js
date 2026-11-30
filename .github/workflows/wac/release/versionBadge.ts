/*
 * A shields.io badge for a version held in a shell variable. It links to that version's NPM page
 * unless another link is given. The badge URL uses `-` to separate label, version and colour, so
 * every dash in the version (`6.5.3-beta.1`) is doubled by the shell when the markdown is written.
 */
export const versionBadge = (
    label: string,
    versionVar: string,
    color: string,
    link = `https://www.npmjs.com/package/create-webiny-project/v/\${${versionVar}}`
) =>
    `[![${label} \${${versionVar}}](https://img.shields.io/badge/${label}-\${${versionVar}//-/--}-${color})](${link})`;
