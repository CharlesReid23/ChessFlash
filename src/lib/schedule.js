import { Rating, State, createEmptyCard, fsrs } from 'ts-fsrs'

// Decides when each card is shown again, with FSRS (the algorithm Anki uses).
//
// `progress` has an entry for every card that was studied before, by card id:
//   { schedule, reviews: [{ time, correct }] }
// `schedule` is what FSRS knows about the card, such as when it is due.

const NEW_PER_DAY = 20 // for each deck
const DAY_START = 4 // hour, so studying past midnight still counts as the same day
const LEARN_AHEAD = 20 * 60 * 1000 // ms. Cards due this soon are shown if nothing else is left.

const scheduler = fsrs({ enable_fuzz: true }) // so cards learned together don't stay together

// When the study day that `now` is in started, or a later one
function dayStart(now, daysLater = 0) {
  const day = new Date(now)
  if (day.getHours() < DAY_START) day.setDate(day.getDate() - 1)
  day.setDate(day.getDate() + daysLater)
  day.setHours(DAY_START, 0, 0, 0)
  return day
}

// The new entry for a card after studying it
export function gradeCard(entry, correct, now) {
  const { card } = scheduler.next(
    entry?.schedule ?? createEmptyCard(now),
    now,
    correct ? Rating.Good : Rating.Again,
  )
  const reviews = [...(entry?.reviews ?? []), { time: now.toISOString(), correct }]
  return { schedule: card, reviews }
}

// The cards to study now, in order
export function dueCards(cards, progress, now) {
  const today = dayStart(now)
  const tomorrow = dayStart(now, 1)
  const learning = [] // due within minutes, such as after a mistake
  const review = [] // due on a certain day
  const fresh = []
  let newToday = 0

  for (const card of cards) {
    const entry = progress[card.id]
    if (!entry) {
      fresh.push(card)
      continue
    }
    if (new Date(entry.reviews[0].time) >= today) newToday += 1
    const due = new Date(entry.schedule.due)
    if (entry.schedule.state !== State.Review) {
      if (due - now <= LEARN_AHEAD) learning.push({ card, due })
    } else if (due < tomorrow) {
      review.push({ card, due })
    }
  }

  const byDue = (list) => list.sort((a, b) => a.due - b.due).map(({ card }) => card)
  return [
    ...byDue(learning.filter(({ due }) => due <= now)),
    ...byDue(review),
    ...fresh.slice(0, Math.max(0, NEW_PER_DAY - newToday)),
    ...byDue(learning.filter(({ due }) => due > now)),
  ]
}
