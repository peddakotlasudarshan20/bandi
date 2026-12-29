// What a farmer keeps at one market after the commission agent and the lorry are paid.
export function takeHome({ kg, price, km, ratePerKm, capacityKg, commissionPercent, shared }) {
  const sale = kg * price;
  const commission = (sale * commissionPercent) / 100;
  const wholeHire = km * ratePerKm;
  // Sharing means the rest of the lorry is filled and the hire is split by weight.
  const hire = shared ? (wholeHire * Math.min(kg, capacityKg)) / capacityKg : wholeHire;
  return { sale, commission, hire, net: sale - commission - hire };
}

// Best market first. Markets without a price go last because nothing can be worked out for them.
export function rankMarkets(markets, inputs, ownPrices = {}) {
  return markets
    .map((market) => {
      const typed = Number(ownPrices[market.id]);
      const price = typed > 0 ? typed : market.price?.rupeesPerKg ?? null;
      const result = price ? takeHome({ ...inputs, price, km: market.road.km }) : null;
      return { ...market, usedPrice: price, result };
    })
    .sort((a, b) => (b.result?.net ?? -Infinity) - (a.result?.net ?? -Infinity) || a.road.km - b.road.km);
}
