export const researchOffers = {
  sample: { name: "Free sample", prospects: 3, price: "$0" },
  pilot: { name: "Pilot", prospects: 25, price: "₹3,499" },
} as const;

export function isResearchOffer(value: string): value is keyof typeof researchOffers {
  return value === "sample" || value === "pilot";
}
