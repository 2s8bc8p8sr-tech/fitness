# Decisions

One line per decision, with the reason.

## Milestone 1

- Project lives in `C:\Projects\Fitness\` as §1.2 says, not next to the spec in `C:\Projects\FTP\`: the spec names this folder explicitly.
- `package.json` exists with `"type": "module"` and no dependencies: it makes Node treat the `.js` files as ES modules without warnings; §1.1 only forbids dependencies.
- Plan week never goes below 1 (before the start date, or with more repeats than weeks passed): a week 0 or negative week has no meaning in the plan.
- Checks are stored as `checks.daily` and `checks.weekly` with the day / week key they belong to; resets just empty them: one generic mechanism for every later daily and weekly check.
- UI scale works through one CSS variable `--u` (1 px at 100 %) that every size multiplies: the simplest way to scale everything from one setting.
- Inputs never go below 16 px, even at a ui scale under 100 %: iOS zooms into smaller inputs (§3.10 wins over §4.3 here).
- Toolbar cells shrink their side padding (down to 4 px) when five equal cells wouldn't fit the screen: at 375 px the 10 px padding overflows.
- The sliding highlight moves with `transform` but resizes with `width` / `height` transitions: it is an empty absolutely-positioned block, so this relayouts nothing else; scaling it would distort its corners.
- Theme crossfade adds a class for 250 ms that transitions every color: simpler than tracking every colored element.
- Dividers between settings rows use the disabled text color at 45 %: the spec gives no divider color besides menus.
- The service worker is not registered on localhost unless the address has `?sw` in it: otherwise cache-first would hide every edit during development.
- A new service worker waits until the `update ready` card's `reload` is tapped, then takes over and the page reloads: matches §21.4 without reloading under the owner's finger.
- If saved data can't be read, the app runs on defaults and writes nothing until the owner imports a backup or resets all data: §19.2 says a failed parse never overwrites stored data.
- Settings → plan `reset to defaults` resets program, run plan, prep plan and rest timer, not the start date: restarting the plan has its own confirmed action.
- Color rows are skipped by the appearance tab reset, because resetting the theme row already restores every color.
- Settings rows for features from later milestones (sound test, import backup, reset timeline / meal plan / exercise swaps) are shown grayed out until they are built: §17 says rows that don't apply are grayed out.
- Settings search filters across all tabs, grouped under each tab's name, and disables the tab row and tab reset while a search is active: reset applies to one tab, which is ambiguous during a search.
- Locked choices (phase 2, base, 5k goal) stay visible in disabled text; tapping one shows `locked — unlocks after week 10`.
- Messages count a touch as recent for 3 s: §6.8 doesn't say how recent.
- New message `program restarted` (after restart program): §22.1 has no message for it and every other plan action has one.
- New message `couldn't copy` when the clipboard refuses: otherwise a failed copy looks like success.
- In the installed app, the settings button, the first card and panels sit 16 px lower than §6.3 says: iOS 26+ blurs a band below the status bar that web pages can't turn off, and it blurred the top of the settings button (seen on iPhone Air, iOS 27.2.1).
- Git commits use a generic local identity until the GitHub account exists, then the GitHub noreply address: the repository is public and must not hold personal data (§0.8).
- The service worker downloads files with `cache: 'reload'`: GitHub Pages sends `max-age=600`, so an update published within 10 minutes of the last visit was cached with old files (seen with v2).
- Home-screen mode is also detected with `navigator.standalone` (adds a `standalone` class): a backup in case iOS doesn't match the `display-mode: standalone` media query.

## Milestone 2

- Done buttons and set cells have a 1 px details border: a standard button has no fill or border, so an empty cell would look like plain text.
- Tapping a done item again makes it not done: §3.9 says toggles revert on a second tap.
- Cell rows use a 2 px gap like segmented rows; at 375 px the 8 water cells wrap to two lines, since 8 × 44 px is wider than the card.
- Warm-up set cells are dashed and dimmed and don't take taps (§11.7: they don't count as sets).
- Tapping outside a context menu closes it on the click, not on finger-down, so the tap never reaches what is underneath.
- Import checks the pasted text first and only asks "Import this backup?" when it is valid: no point confirming something that will be refused.
- The setup card replaces the header until steps 1 and 2 are done; step 3 (add to home screen) is only shown outside the installed app and doesn't block finishing. Setting the start date in settings also finishes step 1.
- Step 2 (groceries) counts as done when tapped, and opens food → groceries; tapping it again reverts it.
- `tools/components.html` shows every component on one page for desktop checks. It is a test tool, not part of the app, and the service worker doesn't cache it.
