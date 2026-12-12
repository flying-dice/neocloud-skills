# Fleet Skills migration

The approved [Skills iPhone and iPad baseline](../approval/index.md) governs the browser presentation. Stories 001–013 continue to govern Skills behavior.

- At 900 CSS pixels and wider, Library, the filterable skill list and the reader appear together. From 700 to 899 pixels the Library opens from the list toolbar. Below 700 pixels, Library, list and reader form a stack with a back path to the previous view.
- The reader shows the skill title, Properties, Files and Preview/Source on the reading ground. The controls, focus indicators and selected rows are distinguishable in light and dark appearance.
- Add, edit, rename, copy and delete work against the app endpoints. Refused writes retain the current draft and show the server's reason. The read-only agent operations preserve their existing responses.
- The same build starts at the ordinary and slashless app mount. The checkout and packaged app carry the Fleet controls and Markdown renderer locally.
- The wide reader opens the first skill by default. Compact launches open Library unless a skill link was supplied. Search is available from the list toolbar and keeps its state across reading navigation.
- The window follows the approved card on the shared Fleet UI Kit: the purple accent, the grey Library beside a white list and a white reader, 38 pt tiles in the list and the 48 pt tile in the reader. Desktop windows use the iPad composition. Edit, Copy Text, Add File, renaming and deleting are in the reader's Skill actions menu, which the card shows as its only reader toolbar action; phones also show Edit beside it. Search stays in the list toolbar.

## Installed app review

The iPad captures show the full library, list and reader. The iPhone captures show the same skill reached through compact navigation. The browser review exercised touch and keyboard controls, tag filtering and search, and recovery of a draft after a refused save.

| Device | Light | Dark |
| --- | --- | --- |
| iPad | [Light reader](images/skills-fleet-ipad-light.png) | [Dark reader](images/skills-fleet-ipad-dark.png) |
| iPhone | [Light reader](images/skills-fleet-iphone-light.png) | [Dark reader](images/skills-fleet-iphone-dark.png) |
