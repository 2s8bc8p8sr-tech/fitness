# Manual test checklist

Everything here is checked on the iPhone, in the app opened from the home-screen icon. Items marked **(phone)** can't be tested on a computer at all. Most checks take a few seconds, so the whole list takes about an hour, plus one real run.

Checks marked **say so** (runs, sound and backup) only count as passed when you say they worked. Any other check counts as passed when you don't mention it.

Make a backup first (settings → data → copy backup, then paste it into a note). Importing it at the end undoes all your test taps.

## 1. App and offline

- [ ] **(phone)** The app opens from the home screen without Safari's bars. Nothing is hidden under the status bar or the home indicator.
- [ ] **(phone)** In airplane mode it opens and every section works.
- [ ] **(phone)** After a publish, `update ready` shows on today, and `reload` brings in the new version.
- [ ] The app reopens on the section you used last, and each section keeps its scroll position.
- [ ] Tapping the current section again scrolls it to the top.
- [ ] Double-tapping doesn't zoom. Holding a button doesn't select text.

## 2. Today

- [ ] The header shows the plan week, the weekday and how much of the day is done.
- [ ] The color behind the cards rises when you mark something, and drops when you undo it. It moves for a moment, then stays still.
- [ ] `next up` keeps a meal or workout on top after its time, until `done` or `skip`. Then it shows what's next.
- [ ] `day off` switches to the weekend timeline and meals, until the date you pick.
- [ ] After a week with too little training, today asks whether to do it again.
- [ ] Meals today shows the day's total. The snack is optional and only counts once made.
- [ ] `training today` matches train → today.
- [ ] `made it` uses a portion and says so. Tapping it again gives the portion back.
- [ ] Holding a meal offers `swap today`, `swap always` and `reset to default`.
- [ ] `eat soon` only shows when a prepped item is 3 or more days old. From day 5 no meal uses it.
- [ ] Habits here and in health always match.

## 3. Food

- [ ] Meals are grouped into `no prep needed` and `needs prepped food`, fewest ingredients first. The meal filter works.
- [ ] Marking an ingredient `need` changes its recipes' status and puts it on the shopping list.
- [ ] In a recipe, tapping a prepped item opens the recipe that makes it. Tapping an ingredient offers to change its stock.
- [ ] Cook mode: next and previous work, and two timers can run at once.
- [ ] **(phone)** A timer still ends at the right time after you switch to another app and back, with a beep and a flash.
- [ ] Closing cook mode with `×` and tapping `continue` in food → prep returns to the same step.
- [ ] Finishing a prep plan stores its portions and asks what ran out. `save` puts that on the shopping list.
- [ ] Shopping: `bought` removes the item, and `undo` brings it back.
- [ ] Swiping sideways changes the sub-tab.

## 4. Training

- [ ] Train → today lists the week. Holding a session moves it to another day.
- [ ] Tapping a set cell starts the rest timer. `+30 s` and `skip` work.
- [ ] **(phone)** The end of a rest beeps and flashes.
- [ ] A done set shows its reps, and `−` / `+` change them. Next session shows `last time`. With every set at the top of the range, the next load goes up.
- [ ] `plates` shows what goes on each side. A weight you can't load shows the nearest two.
- [ ] Holding an exercise offers easier, harder and swaps.
- [ ] `finish` asks first when sets are left.
- [ ] The short version runs as a circuit.
- [ ] Mobility: pause, resume and finish work.
- [ ] Program: switching works, and phase 2 stays locked until week 11.
- [ ] Equipment: turning on dumbbell handles unlocks their exercises in the library.

## 5. Running

- [ ] **(phone, say so)** `sound test` beeps and speaks in silent mode.
- [ ] **(phone, say so)** With music playing, `play over music` keeps it going during `sound test`.
- [ ] **(phone, say so)** One real run: cues come at the right moments and the screen stays on.
- [ ] **(phone)** Pocket mode ignores touches in a pocket, and a 1 second hold unlocks it.
- [ ] Pause and resume keep the right time. `end` asks first, except during the cool-down.
- [ ] **(phone)** After switching to another app mid-run, the run is at the right place when you return.
- [ ] Closing with `×` pauses the run, and `continue` returns to it.

## 6. Timeline

- [ ] Today's template is selected, and the line is at the current time.
- [ ] Entries open their screens. `done` marks clear the next morning at 04:00.
- [ ] **(phone)** In edit mode, holding and dragging moves an entry and says its new time.
- [ ] Holding and letting go offers `edit` and `delete`. `add entry` works.
- [ ] Settings → plan → `reset timeline` restores the suggested times.

## 7. Health

- [ ] Tapping glass 5 fills five, and tapping it again leaves four.
- [ ] A weigh-in saves. A second one in the same week replaces it.
- [ ] From the second week on it shows the change and one line of advice.

## 8. Settings

- [ ] Each theme looks right and all text is easy to read. `follow system` switches with the iPhone.
- [ ] Changing one color sets the theme to `custom`.
- [ ] Corner radius, shadows, day progress, ui scale and animation speed change the app right away.
- [ ] UI scale 75 % and 150 %: nothing overlaps on any section.
- [ ] **(phone)** With iPhone Settings → Accessibility → Motion → Reduce Motion on, nothing slides or sloshes.
- [ ] Changed settings have a bold name. Holding one offers `reset to default`.
- [ ] `repeat this week` gives the same week number next monday. `restart program` goes back to week 1.
- [ ] Hiding a section removes it from the toolbar. Hiding a habit removes it from today and health.
- [ ] Search finds settings in every tab.

## 9. Data

- [ ] **(phone, say so)** `copy backup`, then `import backup` with the pasted text, restores everything.
- [ ] Importing random text shows `This isn't a valid backup.` and changes nothing.
- [ ] `reset all data` asks first and starts with the setup card. Import your backup afterwards.

## 10. VoiceOver (optional)

- [ ] **(phone)** Buttons, switches and set cells are read out with a name and their state.
