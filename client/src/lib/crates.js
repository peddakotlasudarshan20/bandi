export const GRID = { along: 9, up: 3, across: 4 };
export const CRATES = GRID.along * GRID.up * GRID.across;

// Turns loads in kg into runs of crates that fill the lorry from the cab backwards.
// Rounding the running total keeps the crates in step with the weight. Every load gets
// at least one crate while there is room, so a small load can still be seen.
export function cratesFor(loads, capacityKg) {
  const crates = [];
  let kg = 0;
  for (const load of loads) {
    kg += load.kg;
    const end = Math.min(CRATES, Math.max(Math.round((kg / capacityKg) * CRATES), crates.length + 1));
    while (crates.length < end) crates.push(load);
  }
  return crates;
}
