# Fleet Skills migration

The approved [Skills iPhone and iPad baseline](../approval/index.md) governs the browser presentation. Stories 001–013 continue to govern Skills behavior.

- At 900 CSS pixels and wider, Library, the filterable skill list and the reader appear together. From 700 to 899 pixels the Library opens from the list toolbar. Below 700 pixels, Library, list and reader form a stack with a back path to the previous view.
- The reader shows the skill title, Properties, Files and Preview/Source on the reading ground. The controls, focus indicators and selected rows are distinguishable in light and dark appearance.
- Add, edit, rename, copy and delete work against the app endpoints. Refused writes retain the current draft and show the server's reason. The read-only agent operations preserve their existing responses.
- The same build starts at the ordinary and slashless app mount. The checkout and packaged app carry the Fleet controls and Markdown renderer locally.
- The wide reader opens the first skill by default. Compact launches open Library unless a skill link was supplied. Search is available from the list toolbar and keeps its state across reading navigation.
- The window follows the approved card on the shared Fleet UI Kit: the purple accent, the grey Library beside a white list and a white reader, 38 pt tiles in the list and the 48 pt tile in the reader. Desktop windows use the iPad composition. Edit, Copy Text, Add File, renaming and deleting are in the reader's Skill actions menu, which the card shows as its only reader toolbar action; phones also show Edit beside it. Search stays in the list toolbar.

## Design notes for the product owner

Recorded under the product owner's rulings of 13 December 2026 ([portfolio decisions, "Product owner rulings, 13 December 2026"](https://github.com/flying-dice/neocloud-apps/blob/main/design/2026-12-12-portfolio-decisions.md)), which name each case below.

- **Search on the iPad and desktop list (story 003).** The iPad card's list bar draws only Add Skill. Story 003 puts a search field above the list, so the list bar keeps its search button (Find a skill) beside Add Skill from 700 pt up, and the field opens under the count. Controls a story needs that the card does not draw stay visible.
- **Edit and More on the phone reader (stories 007 and 013, with 011).** The iPhone card's reader bar draws only the compose (Edit) button. Story 007 puts Delete Skill in the skill's More menu, red and last, and story 013 puts Copy in the More menu when narrow; Add File and the renames sit there with them. So the phone reader bar shows Edit (story 011's editor) and the Skill actions More.
- **Tags in name order (story 012).** The iPad card's sample Library lists release, quality, writing; story 012 lists the tags "in name order", so the build lists quality, release, writing. A story's rule beats the card's sample content.

## Installed app review

The iPad captures show the full library, list and reader. The iPhone captures show the same skill reached through compact navigation. The browser review exercised touch and keyboard controls, tag filtering and search, and recovery of a draft after a refused save.

| Device | Light | Dark |
| --- | --- | --- |
| iPad | [Light reader](images/skills-fleet-ipad-light.png) | [Dark reader](images/skills-fleet-ipad-dark.png) |
| iPhone | [Light reader](images/skills-fleet-iphone-light.png) | [Dark reader](images/skills-fleet-iphone-dark.png) |
