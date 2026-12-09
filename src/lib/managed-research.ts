export const researchOffers = {
  sample: { name: "Free sample", accounts: 3, price: "$0" },
  pilot: { name: "Pilot", accounts: 25, price: "₹3,499" },
} as const;

export function isResearchOffer(value: string): value is keyof typeof researchOffers {
  return value === "sample" || value === "pilot";
}
