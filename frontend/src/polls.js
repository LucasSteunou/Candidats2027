import { sondages } from "./content.js";

const DAY = 86_400_000;
export const WINDOW_DAYS = 30;

const mean = (values) => values.reduce((a, b) => a + b, 0) / values.length;
const pollDate = (poll) => Date.parse(poll.terrain[1]);

/** A score published as "<1" is shown as published and counts for 0.5 in every computation. */
export const scoreValue = (score) => (score === "<1" ? 0.5 : score);

/** One value per poll: the mean of the hypotheses in which the candidate was tested. `raw` keeps the scores as published. */
export function pollMeans(polls, id) {
  return polls
    .flatMap((poll) => {
      const raw = poll.hypotheses.map((h) => h.scores[id]).filter((v) => v !== undefined);
      const scores = raw.map(scoreValue);
      return scores.length ? [{ poll, date: pollDate(poll), value: mean(scores), scores, raw }] : [];
    })
    .sort((a, b) => a.date - b.date);
}

/** Mean of the poll values in the window ending at `end` (inclusive), with the lowest and highest scores behind it. */
export function windowAverage(points, end, days = WINDOW_DAYS) {
  const inWindow = points.filter((p) => p.date <= end && p.date > end - days * DAY);
  if (!inWindow.length) return null;
  const raw = inWindow.flatMap((p) => p.raw).sort((a, b) => scoreValue(a) - scoreValue(b));
  return { value: mean(inWindow.map((p) => p.value)), n: inWindow.length, min: raw[0], max: raw.at(-1) };
}

/** Rolling average at each distinct poll date. */
export function rollingAverage(points, days = WINDOW_DAYS) {
  const dates = [...new Set(points.map((p) => p.date))];
  return dates.map((date) => ({ date, value: windowAverage(points, date, days).value }));
}

export const latestPollDate = Math.max(...sondages.sondages.map(pollDate));
export const pollDomain = [
  Math.min(...sondages.sondages.map((p) => Date.parse(p.terrain[0]))) - 4 * DAY,
  latestPollDate + 4 * DAY,
];

const trends = new Map();
/** Everything the screens show about one candidate's polls. */
export function candidatePolls(id) {
  if (!trends.has(id)) {
    const points = pollMeans(sondages.sondages, id);
    trends.set(id, { points, line: rollingAverage(points), latest: windowAverage(points, latestPollDate) });
  }
  return trends.get(id);
}
