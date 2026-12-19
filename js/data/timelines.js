// The suggested day (spec §14.1), one template for weekdays and one for
// weekends. Entry: { id, time, label, link?, day?, recipe? }.
//   link: what the entry opens (LINKS). training takes its content from the
//         day's schedule, meal links from today's meals.
//   day:  only on this day of the week (5 = saturday, 6 = sunday).

export const LINKS = ['breakfast', 'lunch', 'snack', 'smoothie', 'dinner', 'training', 'prep', 'shopping', 'weigh-in', 'recipe'];

export const timelines = {
  weekday: [
    { id: 'wake', time: '07:30', label: 'wake up — glass of water' },
    { id: 'breakfast', time: '07:45', label: 'breakfast', link: 'breakfast' },
    { id: 'school-1', time: '08:15', label: 'school' },
    { id: 'lunch', time: '12:30', label: 'home — lunch', link: 'lunch' },
    { id: 'school-2', time: '14:00', label: 'school' },
    { id: 'home', time: '18:00', label: 'home' },
    { id: 'snack', time: '18:15', label: 'snack', link: 'snack' },
    { id: 'training', time: '18:45', label: 'training', link: 'training' },
    { id: 'smoothie', time: '19:50', label: 'smoothie', link: 'smoothie' },
    { id: 'dinner', time: '20:30', label: 'dinner', link: 'dinner' },
    { id: 'tomorrow', time: '21:30', label: 'prep tomorrow — overnight oats for lunch', link: 'recipe', recipe: 'overnight-oats' },
    { id: 'screens', time: '22:30', label: 'screens off' },
    { id: 'sleep', time: '23:00', label: 'sleep' },
  ],
  weekend: [
    { id: 'wake', time: '10:00', label: 'wake up — glass of water' },
    { id: 'weigh-in', time: '10:00', label: 'weigh-in — before eating', link: 'weigh-in', day: 6 },
    { id: 'breakfast', time: '10:30', label: 'breakfast', link: 'breakfast' },
    { id: 'training', time: '12:00', label: 'training', link: 'training' },
    { id: 'lunch', time: '14:00', label: 'lunch', link: 'lunch' },
    { id: 'shopping', time: '15:00', label: 'shopping', link: 'shopping', day: 5 },
    { id: 'prep', time: '15:00', label: 'meal prep — ≈ 1.5 h', link: 'prep', day: 6 },
    { id: 'smoothie', time: '17:00', label: 'smoothie', link: 'smoothie' },
    { id: 'dinner', time: '20:00', label: 'dinner', link: 'dinner' },
    { id: 'screens', time: '23:30', label: 'screens off' },
    { id: 'sleep', time: '00:00', label: 'sleep' },
  ],
};
