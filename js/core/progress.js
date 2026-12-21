// How much of today is done: the level of the color behind the cards. It counts
// the meals (the snack only once it's made), today's planned training (mobility on a rest day) and every
// habit that is shown; water counts per glass. Pure functions.

import { appDay, dayIndex, planWeek } from './dates.js';
import { MEAL_SLOTS, OPTIONAL_SLOTS, isMade } from './food.js';
import { weekSchedule } from './training.js';
import { GLASSES, habitDone, waterCount } from './health.js';
import { HABITS } from './state.js';

/** The share of each thing of today that is done, as numbers from 0 to 1. */
export function dayParts(state, training, now) {
  const day = appDay(now);
  const week = planWeek(state.plan.startDate, now, state.plan.repeats);
  const planned = weekSchedule(state, training, week)[dayIndex(day)].items.filter((i) => !i.optional || i.done);
  return [
    ...MEAL_SLOTS.filter((slot) => !OPTIONAL_SLOTS.includes(slot) || isMade(state, day, slot)).map((slot) => Number(isMade(state, day, slot))),
    ...(planned.length ? planned.map((i) => Number(Boolean(i.done))) : [Number(Boolean(state.checks.daily.mobility))]),
    ...HABITS.filter((id) => state.settings.habits[id] !== false)
      .map((id) => (id === 'water' ? waterCount(state) / GLASSES : Number(habitDone(state, id)))),
  ];
}

/** 0 to 1. */
export function dayProgress(state, training, now) {
  const parts = dayParts(state, training, now);
  return parts.reduce((sum, p) => sum + p, 0) / parts.length;
}
