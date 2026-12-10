# Approved NeoCloud visual baseline

The product owner approved the iPhone and iPad review on 3 December 2026. Start the port from the [product requirements](../index.md) and compare the result with the [iPhone baseline](iphone.png) and [iPad baseline](ipad.png). The original [versioned approval packet](https://github.com/flying-dice/neocloud-apps/blob/bfb6c0c06ed44d9dfe0c6b226ed6769508f802b2/design/2026-12-03-migration-review/README.md) records the approval across all applications.

## Previous implementation comparison

- [iPhone web capture](actual/iphone.png) and [pixel difference](actual/iphone-diff.png) at 402 × 874 CSS pixels, DPR 3.
- [iPad web capture](actual/ipad.png) and [pixel difference](actual/ipad-diff.png) at 1032 × 1376 CSS pixels, DPR 2.

The previous Framework7 build supplied the panel, navbar, list, searchbar, segmented controls, cards, chips, Actions, popup and dialogs. The custom reading layout keeps Properties and Files above the rendered body and wraps source lines. The OS status bar, exact native toolbar and card chrome, and precise reading and list spacing differ in the web view.

- [Framework7 Panel](https://framework7.io/docs/panel)
- [Framework7 List](https://framework7.io/docs/list-view)
- [Framework7 Segmented](https://framework7.io/docs/segmented)

The [Fleet migration design](../designs/003-fleet-skills.md) records the current browser layout decisions. The browser uses the host window and omits the device status bar.
