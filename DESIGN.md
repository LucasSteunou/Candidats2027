# Design

The values live in `frontend/src/tokens.css`. This page gives the reasons, so that a new screen can be drawn the same way.

## Direction

- **Product.** Compares the candidates of the 2027 presidential election on one identical, sourced grid, mostly on phones.
- **World.** The boards put up outside polling stations. The electoral code gives every candidate the same surface on them (article L.51), and the posters are heavy black type on coloured paper: the press law of 1881, as first published, kept white paper for official notices (article 15). This site is not an official notice, so it is printed on colour.
- **Colour.** One ink on six papers. The paper says which section is open. It never stands for a candidate, a party or a judgement.
- **Moment.** The wall of the home page: every candidacy on a panel of the same size, with its grid of answers.
- **Signature.** The cell. One square per key question, always in the same place: filled when the candidate has answered in public, empty when not.

## Colour

Most hues already belong to a party in France, so none of them can be the colour of the site. Each section takes its own paper, and all the papers have the same lightness.

| Section | Paper | Hue |
| --- | --- | --- |
| Candidats, and every fiche | sea green | 180 |
| Comparer | yellow | 100 |
| Quiz | orange | 60 |
| Sondages | pink | 20 |
| Recherche | blue | 235 |
| Méthode | lilac | 305 |

- `data-section` on `<html>` sets the hue. Every other colour is computed from it: `--paper` for the title block, `--sheet` where people read, `--tint` one step below, `--ink`, `--ink-2` and `--muted` for text.
- All fiches use the same paper. Never give a candidate a colour, in a chart either: the line being read is in ink, the others are lighter.
- Never blue, white and red together. It would look official: the electoral code also keeps candidates from using the three colours in a way that recalls the national emblem (article R.27).
- No green for good or red for bad. A state is shown by a shape or a word.
- Text has a contrast of at least 5:1 on every paper, in both themes.

## Type

One variable font, Archivo (SIL Open Font License), cut down to the characters and the axes the site uses.

- Poster cut, width 62 and weight 800: page titles, names, figures, answers. Class `.poster`.
- Text cut, width 100, weights 400 to 600: everything else.
- Family names are in capitals, as on French administrative papers. Nothing else is. The stylesheet does it, so that the text stays readable for a screen reader and for a search.
- A name has the same size for everyone. The longest one sets it (`--t-name`, `--t-panel`). Never fit a name to its box.

## Shape and space

- Square corners everywhere. 2px ink rules between panels and sections, 1px hairlines inside them. No shadow.
- 4px grid (`--s1` to `--s7`), 16px gutters on a phone.
- Anything a finger presses is at least 44px high, or has an invisible area of that size around it.

## The cell

- `Cells` draws a row of them, from a string of 0 and 1. On the wall there is one row per theme. On a fiche the same rows open the themes.
- In the comparator, a question with a fixed choice shows one cell per candidate who holds each position. A question answered by a figure has none.
- In the quiz, a row has one cell per opinion given, in the same order for every candidate: filled when the candidate agrees, outlined in ink when the candidate holds the opposite position, empty when nothing is public. The progress row follows the site's rule: filled once the reader has answered.
- The mark « 27 », the icon, the points of the charts and the boxes of the candidate picker are cells too. Do not use it as decoration.

## The quiz

- A statement is a poster: it fills the phone, and the answers sit at the foot, in the same place on every question. For on the left, against on the right. One tap answers and opens the next statement.
- The closest candidate takes the size of a name on a fiche. Those within 3 points are shown together in alphabetical order, one per line, in the same height: the more there are, the smaller the names. The block above the theme filter never changes size, because the filter would move under the finger.
- Every score opens on the answers behind it, with their sources. The words « consigne de vote » stay next to the result.

## Motion

- A press, 140 ms. A sheet, a fold or the open section in the navigation, 240 ms. A sheet leaves faster than it comes in.
- Nothing moves on its own. With reduced motion, everything appears at once.

## Turned down

- **Violet as the single accent** (the previous version). It reads as the default accent of generated interfaces, and a single hue ends up being the colour of the site.
- **Black on zinc grey, with no hue at all.** Neutral, but sad, and the sections looked alike.
- **A colour per candidate or per party.** The charts would be faster to read, and the site would no longer be neutral.
- **Green for the quiz.** Next to a result, it would say that agreeing is good. It is also the colour of a party.
- **A slider, or one answer per line.** Neither leaves room for the statement on a phone.
- **A score for everyone.** With three positions in common, 100 % means nothing.
- **Portraits.** They would need the same quality and the same rights for everyone.
