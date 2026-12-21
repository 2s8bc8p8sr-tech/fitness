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

## Milestone 3

- Content: 10 breakfasts, 10 lunches, 17 dinners (3 prepped bowls also count as lunches), 10 snacks and smoothies, 12 prep recipes and 3 prep plans. Estimates are rough per-serving numbers.
- Extra ingredients beyond §9.2: none were needed outside the list. Recipe amounts are only shown for reference; stock is have / low / need only (§10.3).
- Components added for prep plans B and C: cooked chicken, chicken rice bowl, cooked pork, pork and potato bowl. Only the pasta sauce is tagged `sauce`.
- Browned beef (prep A) stores nothing by itself: its beef goes into the sauce, the egg bake and the bowls, so it produces no component.
- Stock is saved only for ingredients you change; anything never touched uses the default (staples have, the rest need). New ingredients in later versions then get the right default without a migration.
- Setting a staple to `need` is stored as `low`: staples only have `have / low` (§7.3).
- Finishing a prep plan replays its recipes in order, so packing uses the rice made earlier in the same plan. Plan A stores 17 portions, as in §9.4; B stores 17 and C 19.
- Portions are taken from the oldest batch first, so older food goes first.
- `made it` can be tapped again to undo it (§3.9): the portions go back into the batch they came from.
- `made it` messages: `enjoy — 1 portion used`; other counts say `enjoy — 2 portions used`, and meals that use no stored food just say `enjoy`.
- The slot `made it` marks from a recipe card: the slot that today's plan shows the recipe in, else its first meal slot.
- `running low on anything?` shows on the recipe card only; `made it` on today shows the message without it.
- Weekday dinner rotates by weekday through the ready dinners that use stored components; when none is ready, the best ready dinner is suggested. Weekend dinner is the best ready dinner.
- When nothing at all is ready for a slot, today shows the closest recipe (fewest missing) with its availability.
- Blocked recipes use secondary text, not the destructive color: red is kept for food to throw out.
- Long-press menus that list recipes (swaps) show the availability on a second line, and long menus scroll inside the screen.
- `add missing to shopping` also adds the ingredients a missing component needs (for example, the rice for cooked rice).
- Shopping reasons, in order: the recipe it was added for, then this week's prep plan, then `low`. A `need` item with no reason shows just its name.
- Cook mode keeps its session and timers in the saved state: `×` closes the panel without losing the step, and food → prep shows `continue` and `stop`. Starting a different recipe or plan replaces the old session.
- Cook timers: tap a running timer's button to pause or resume it; tap a finished chip to clear it; long press a chip to cancel it. When timers end, one beep and one flash play, even if several ended while the app was away.
- The flash stays visible (150 ms) when animations are off, since it tells you a timer ended.
- New messages: `meal plan reset` (settings → plan → reset meal plan).
- The screen wake lock is best effort in cook mode; the one-time `screen may turn off` notice comes with runs in milestone 5.

## Shortcuts update (approved 2026-12-18, before milestone 4)

Additions to the spec that you approved: quality-of-life links across food.

- Recipe card: a prepped item (e.g. cooked rice) opens the prep recipe that makes it, on top of the card; `×` goes back. A missing item that can be made now gets a `prep <item>` button that opens cook mode for it.
- Recipe card: tapping an ingredient opens a menu with `mark have / low / need` and `add to shopping` (with the recipe as the reason).
- Stored food (food → prep and eat soon): tapping a batch opens `<item> — what you can make`, the meals that use it (ready first) and its prep recipe. Long press still offers `throw out`.
- Shopping: `bought` shows the message with an `undo` button for 4 s. Each store section with 2 or more items has `bought all`.
- Cook mode: under each step, the step's recipe ingredients and amounts (`for brown rice: brown rice 500 g · salt 1 tsp`). Tapping a running timer chip jumps to its step; a finished chip still clears. Running or paused timers get `+1 min`.
- Tapping the current section in the toolbar scrolls it to the top.
- Swiping left or right on food (and later train) changes sub-tab. Only quick, clearly sideways swipes count, and not ones that start on a segmented row, so have / low / need rows can't change tab by accident.
- Not built: links like `#food/prep` for iOS Shortcuts. On iPhone a link opens Safari, which keeps separate data from the home-screen app, so it would open an empty app.

## Milestone 4: training

- Barbell loads only use weights the owned plates can make. With one pair each of 2, 5 and 10 kg that is 8, 12, 18, 22, 28, 32, 38 and 42 kg, so after 12 kg comes 18 kg. The spec's example `next time — 16 kg` would need two pairs of 2 kg plates.
- The load field's `−` and `+` move between possible loads. A barbell weight can still be typed freely; the line under it then shows the nearest loads. Dumbbell loads snap to one you own.
- `hit the top` is stored with its day. It takes effect when a workout starts on a later day, so reopening today's workout changes nothing. Changing the load by hand clears it.
- When no heavier load exists, each `yes` moves the hint one step on: more reps, tempo, pause, harder variation.
- Pull-up work is always 3 sets, as in its own table (§11.5), also in weeks 1–2. One try is enough for the pull-up test, so the second cell doesn't count as a set left.
- `easier` and `harder` are kept like `swap always`, because they are progress. `swap today` is there for one easy day.
- A swap keeps the program's reps, except between timed and counted exercises, which use the new exercise's own range.
- `first pull-up done` can be undone by long pressing that entry.
- `short version` works for every program: a-type sessions use short a, b-type sessions short b. Circuits start the rest timer when the whole round is done.
- A done session is stored by the day it was planned for, so moving it keeps its sets. You can move it to today or a later day of this week. Locked phase 2 falls back to core a/b.
- Until milestone 5 a run has `mark as done` instead of a run screen.
- Closing mobility pauses it; it continues the same day. Thoracic rotations get 40 s per side for the 10 rotations. The list takes just under 9 min.
- Dumbbell handles are assumed to weigh 2 kg each with collars. Exercises with two dumbbells need every plate size twice.
- The Turkish get-up uses the 6 kg dumbbell, because the only kettlebell is 16 kg and the spec wants it light.
- Added the unit `per side` for one-arm exercises.
- The plate calculator opens from the `plates` button, because tapping the number itself lets you type it (§6.11).
- New messages: `exercise swaps reset`, `mobility done`, `moved to sat`, `no other days left this week`. After `yes` with no heavier load, the message is the next hint, e.g. `next time — tempo — take 3 s to lower`.

## Milestone 5: running

- The totals in §13.1 count the last walk too (6 × 3 min = 18 min), so every run/walk repeat ends with its walk, then the cool-down starts.
- Week 10 ends with 25 min nonstop: it's the last run of that week, also after moving runs. From week 11, couch to 25 min stays at 25 min nonstop.
- `base` and `5k goal` start at their own week 1 in the week you choose them. Base long runs go 25, 30, 35, 40, then stay at 45 min.
- The 5k goal is timed, because the app has no GPS. Its last run is called `5 km run` and lasts 40 min: pick a 5 km route and tap `end` when you finish. After week 6 it keeps easy runs of 30 to 35 min.
- The 5k interval run is on Thursday, or Wednesday in phase 2 (instead of the easy 25 min). It starts with 5 easy minutes. New spoken cues: `run faster`, `run easy`.
- When halfway falls on an interval change, one cue says both: `halfway, run now`.
- `end` asks `End this run?` first (new confirmation). Ending during the cool-down counts as done without asking; ending earlier doesn't.
- `×` pauses the run, and the card then offers `continue` for the rest of that day. After a reload in the middle of a run, the app goes straight back to it. A run that ended more than 30 min ago without the app open is dropped, not marked as done.
- The run screen has a `pocket mode` button to lock it again. A hold is canceled if the finger moves more than 30 px.
- The reflective note shows on every weekday run, since the app doesn't know the sunset time.
- The wake-lock notice is a one-time popup with `ok`, because a 2 s message is too short to read.
- `mark as done` stays on the run card for runs done without the app.

## Milestone 6: timeline, today and health

- In edit mode a long press does two jobs (§14.2): hold and drag moves an entry, hold and let go opens the menu with `edit` and `delete`.
- Entries that only count on one weekend day (weigh-in, meal prep, shopping) are separate entries. The day's timeline leaves the other day's out, and edit mode shows them all with `saturday only` / `sunday only`.
- The sunday weigh-in is its own linked entry at 10:00, right after waking up.
- Moving an entry to the very start or end puts it 30 min before the first or after the last one.
- Entries carry a `done` button only on the template that applies today. Timeline marks are separate from `made it` and finished workouts, but `next up` skips an entry when either one is done.
- `next up` is hidden when nothing is left for the day. Its button for a meal is `cook` when the recipe is ready, otherwise `open recipe`.
- Tapping `training` on the timeline opens the workout. For runs and rest days it opens train → today, so a tap never starts a run by accident.
- `prep tomorrow` opens the overnight oats recipe.
- Saving a second weight in the same week corrects it. After a skipped week the gain is judged per week, so a weight's week is stored next to the two values.
- A first low week (under 0.25 kg, which the spec leaves open) shows `below target — see how next week goes`. The extra smoothie advice comes after the second one.
- Added messages: `weigh-in saved`, `timeline reset`.
- The water glasses are 39 px wide on a 375 px screen, so all eight fit on one line. They stay 44 px tall.

## Milestone 7: finish

- **Day progress** (your idea, not in the spec): a solid color in the primary color rises behind the cards as the day gets done, with a faint copy in front so the surface shows across the whole screen. It counts the five meals, today's training (mobility on a rest day) and every habit that is shown, with water per glass. Optional runs only count once they're done. At 0 % a strip still shows behind the toolbar.
- It moves only when the level changes or the app opens, so nothing runs in between (§20.5). It doesn't react to tilting the phone. Two new durations: rise 900 ms, slosh 2600 ms.
- Settings → appearance → `day progress` turns it off (on by default). The header on today also says `47 % done`.
- **Contrast:** the colors in §4.2 stay as they are, but small text in them was too faint (2.6:1 for secondary text in light). Secondary, primary and destructive *text* now moves toward the text color until it reads well: at least 4.5:1 in every preset, also on tinted cards. Disabled controls keep the faint color.
- Button labels on primary and destructive are near-black where white is too faint (dark and dark & orange). This differs from the white in §4.2.
- Small buttons (− and +, `bought all`, `undo`) look the same but have a 44 px touch area.
- Cards fade in when they're shown or their section opens. Toolbar cells slide when a section is hidden or shown.
- Rows inside lists appear without an animation, because lists are redrawn on every change.
- One shared clock wakes once a minute while the app is visible, for the time line, `next up` and the 04:00 reset. It replaces two 15 s timers.
- Screen readers: panels and popups are marked as modal, and `made it` and `bought` also say which meal or item they belong to.
- From 130 % ui scale, rows stack and button labels wrap. The toolbar's labels shrink when they'd leave the screen.

## After milestone 7

- **Availability counts the whole prep chain** (your report; changes §10.2). A missing prepped item used to count as one thing, so the packed bowls looked `almost there`. Now it counts itself plus everything its own prep is missing: groceries and other preps. A recipe with one prep left that can be made right now is still `almost there`.
- `add missing to shopping` follows the same chain, so a chicken bowl also adds the chicken and the rice.
- The last meals group is called `needs shopping or prep`, and a recipe lists what's missing in the order to do it (`then prep beef rice bowl`).
- Packing beef bowls now says to brown the beef first if it's still raw. Only prep plan A did that in a separate step.

## After the critique (approved 2026-12-21)

- **Next up** (changes §7.2): meals, training, prep, shopping and the weigh-in stay on top as `unfinished` after their time, until they're done or skipped. Training comes first, then the newest; two show at once, the rest as a count. School, sleep, rest days and the snack just pass.
- **Missed weeks** (changes §8.2): after a week with under two thirds of its sessions, today asks whether to do it again. Weeks the app wasn't opened in count as missed. Today also shows the newest missed session, with `move to today`.
- `repeat this week` now starts next monday, as §8.2 describes. It used to set the current week back at once.
- **Old food** (changes §10.5): portions of 5 or more days old aren't counted, suggested or used. They stay listed until thrown out. The app has no freezer, so frozen portions count as old too.
- Without stored food, suggestions take turns by day, and breakfast and lunch don't suggest the same recipe. Otherwise friday to sunday repeated one dinner.
- **After a prep** the app asks `What ran out?`. Things used in large amounts are ticked, pantry packs and small amounts (50 ml milk) aren't, because `need` blocks every meal that uses them.
- **Reps** (changes §3.5 and §11.6): each done set stores its reps, for the newest session per exercise and the one before it. The question `hit the top of the range on every set?` is gone: the app sees it from the reps. A set starts at last time's reps, or the low end after a load change.
- **The snack is optional:** it counts toward the day and the total only once it's made. Meals today shows the day's estimated total and the target from §9.1.
- **Sound over music:** iOS lets web audio either sound in silent mode or mix with music, not both for certain. `play over music` (settings → sound, off by default) chooses mixing.
- **Testing rule:** runs, sound and backup only pass when the owner says so. Other checks pass when they aren't mentioned.
- **Day off** (on today, with a last day): weekend timeline and weekend meals. Training stays as planned.
- **Meals tab** (changes §7.3): two groups, `no prep needed` first and `needs prepped food` after, instead of groups by availability. Each is sorted by ingredient count, which includes what's in the prep and leaves out optional ingredients. Each row still shows its availability.
