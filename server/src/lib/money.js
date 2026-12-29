// Splits the lorry hire by weight in whole rupees. Rounding each share on its
// own can leave the total a few rupees off, so leftover rupees go to the loads
// that lost the most in rounding down (largest remainder method).
export function splitHire(totalRupees, loads) {
  const totalKg = loads.reduce((sum, load) => sum + load.kg, 0);
  if (!totalKg) return [];

  const shares = loads.map((load, index) => {
    const exact = (totalRupees * load.kg) / totalKg;
    return { index, rupees: Math.floor(exact), remainder: exact % 1 };
  });

  let left = totalRupees - shares.reduce((sum, share) => sum + share.rupees, 0);
  const byRemainder = [...shares].sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const share of byRemainder) {
    if (left <= 0) break;
    share.rupees += 1;
    left -= 1;
  }
  return shares.map((share) => share.rupees);
}
