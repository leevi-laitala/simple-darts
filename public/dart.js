// A dart is written as a short label: "20", "D20", "T20", "25", "D25" or "0".
// These labels are what the cards show and what gets saved.

export const DARTS_PER_TURN = 3;

const LABEL = /^(0|25|D25|[DT]?([1-9]|1\d|20))$/;

export function parseDart(label) {
  if (!LABEL.test(label)) throw new Error(`Not a dart: ${label}`);
  const multiplier = label[0] === 'D' ? 2 : label[0] === 'T' ? 3 : 1;
  const number = Number(label.replace(/^[DT]/, ''));
  return { label, multiplier, number, points: multiplier * number };
}

export const totalOf = (darts) => darts.reduce((sum, dart) => sum + dart.points, 0);
