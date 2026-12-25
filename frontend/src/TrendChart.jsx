import { useState } from "react";

import { activeCandidatures, candidature } from "./content.js";
import { fmtDate, fmtPct, fmtScore, monthName, plural } from "./format.js";
import { WINDOW_DAYS, candidatePolls, pollDomain, scoreValue } from "./polls.js";
import { useWide } from "./ui.jsx";

// One scale for every candidate, on every page.
const Y_MAX = Math.ceil(Math.max(...activeCandidatures.flatMap((c) => candidatePolls(c.id).points.flatMap((p) => p.scores))) / 10) * 10;
const Y_TICKS = Array.from({ length: Y_MAX / 10 + 1 }, (_, i) => i * 10);

function monthTicks([start, end]) {
  const ticks = [];
  const d = new Date(start);
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 1);
  for (; d.getTime() <= end; d.setUTCMonth(d.getUTCMonth() + 1)) ticks.push(d.getTime());
  return ticks;
}

export function describePoll({ poll, raw }) {
  const sorted = [...raw].sort((a, b) => scoreValue(a) - scoreValue(b));
  const [lo, hi] = [sorted[0], sorted.at(-1)];
  const range = lo === hi ? fmtPct(lo) : `${fmtScore(lo)} à ${fmtPct(hi)}`;
  return `${poll.institut}, du ${fmtDate(poll.terrain[0])} au ${fmtDate(poll.terrain[1])} : ${range} (${plural(raw.length, "hypothèse")})`;
}

/**
 * Poll scores of one candidate over time: a dot per poll, a bar from its lowest to its highest hypothesis, the rolling
 * average as a line. `context` draws the averages of the other candidates behind it, lighter.
 */
export default function TrendChart({ id, context = [] }) {
  const wide = useWide();
  const [active, setActive] = useState(null);
  const { nom } = candidature(id);
  const { points, line } = candidatePolls(id);
  if (!points.length) return <p className="note">Aucun sondage saisi pour cette candidature.</p>;

  const [W, H] = wide ? [1100, 420] : [360, 270];
  const M = { top: 12, right: wide ? 84 : 58, bottom: 26, left: 24 };
  const x = (d) => M.left + ((d - pollDomain[0]) / (pollDomain[1] - pollDomain[0])) * (W - M.left - M.right);
  const y = (v) => H - M.bottom - (v / Y_MAX) * (H - M.top - M.bottom);
  const path = (l) => l.map((p, i) => `${i ? "L" : "M"}${x(p.date).toFixed(1)},${y(p.value).toFixed(1)}`).join("");
  const last = line.at(-1);
  const shown = points.includes(active) ? active : null; // the poll picked for another candidate is not one of these

  // Any touch or drag selects the poll nearest in time (then in height, for polls ending the same day),
  // so a fingertip never has to land on a dot.
  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width) return;
    const px = ((event.clientX - box.left) * W) / box.width;
    const py = ((event.clientY - box.top) * H) / box.height;
    const distance = (p) => Math.abs(x(p.date) - px) * 100 + Math.abs(y(p.value) - py);
    setActive(points.reduce((best, p) => (distance(p) < distance(best) ? p : best)));
  };
  const step = (event) => {
    const move = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    const at = shown ? points.indexOf(shown) + move : points.length - 1;
    setActive(points[Math.min(points.length - 1, Math.max(0, at))]);
  };

  return (
    <figure className="trend">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Intentions de vote pour ${nom} : ${plural(points.length, "sondage")}, moyenne actuelle ${fmtPct(last.value)}. Flèches gauche et droite pour parcourir les sondages.`}
        tabIndex="0"
        onPointerDown={pick}
        onPointerMove={pick}
        onKeyDown={step}
      >
        {Y_TICKS.map((t) => (
          <g key={t}>
            <line className="grid" x1={M.left} x2={W - M.right} y1={y(t)} y2={y(t)} />
            <text className="tick" x={M.left - 6} y={y(t)} dy="0.32em" textAnchor="end">
              {t}
            </text>
          </g>
        ))}
        {monthTicks(pollDomain).map((t) => (
          <text key={t} className="tick" x={x(t)} y={H - 6} textAnchor="middle">
            {monthName(t)}
          </text>
        ))}
        {context.filter((c) => c !== id).map((c) => (
          <path key={c} className="trend-context" d={path(candidatePolls(c).line)} />
        ))}
        {points.map((p) => (
          <line key={p.poll.id} className="trend-range" x1={x(p.date)} x2={x(p.date)} y1={y(Math.min(...p.scores))} y2={y(Math.max(...p.scores))} />
        ))}
        {shown ? <line className="crosshair" x1={x(shown.date)} x2={x(shown.date)} y1={M.top} y2={H - M.bottom} /> : null}
        {points.map((p) => (
          <rect
            key={p.poll.id}
            className={p === shown ? "trend-dot is-active" : "trend-dot"}
            x={x(p.date) - (p === shown ? 6 : 3.5)}
            y={y(p.value) - (p === shown ? 6 : 3.5)}
            width={p === shown ? 12 : 7}
            height={p === shown ? 12 : 7}
          />
        ))}
        {line.length > 1 ? <path className="trend-line" d={path(line)} /> : null}
        <text className="end-label poster" x={x(last.date) + 10} y={y(last.value)} dy="0.32em">
          {fmtPct(last.value)}
        </text>
      </svg>
      <figcaption aria-live="polite">
        {shown
          ? `${describePoll(shown)}. Moyenne sur ${WINDOW_DAYS} jours à cette date : ${fmtPct(line.find((p) => p.date === shown.date).value)}.`
          : "Parcourez la courbe pour lire un sondage."}
      </figcaption>
    </figure>
  );
}
