import basics from './basics.js';
import advanced from './advanced.js';

export const TIERS = [
  { name: 'Newbie', from: 0 }, { name: 'Pupil', from: 1200 }, { name: 'Specialist', from: 1400 }, { name: 'Expert', from: 1600 },
  { name: 'Candidate Master', from: 1900 }, { name: 'Master', from: 2100 }, { name: 'Grandmaster', from: 2400 },
];

export const LESSONS = [...basics, ...advanced];

export const tierFor = (rating = 0) => TIERS.findLastIndex((t) => rating >= t.from);

/** The first unfinished lesson at your tier, otherwise the first unfinished one anywhere. */
export function nextLesson(rating, learned) {
  const open = LESSONS.filter((l) => !learned.has(l.id));
  return open.find((l) => l.tier >= tierFor(rating)) || open[0] || null;
}
