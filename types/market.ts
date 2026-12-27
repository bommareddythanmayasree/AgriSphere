export type MarketplaceCategory =
  | "Seeds"
  | "Fertilizers & Nutrients"
  | "Irrigation Equipment"
  | "Machinery & Tools"
  | "Crop Protection"
  | "Produce (Farmer Sell)";

export interface MarketplaceListing {
  id: string;
  title: string;
  category: MarketplaceCategory;
  listingType: "Buy Input" | "Rent Equipment" | "Sell Produce";
  priceInr: number;
  unit: string;
  sellerName: string;
  location: string;
  state: string;
  availability: "In Stock" | "Limited" | "Pre-Order";
  verifiedBadgeNote: string;
  description: string;
  image?: string;
}

export interface MandiPriceRow {
  id: string;
  commodity: string;
  variety: string;
  mandi: string;
  district: string;
  state: string;
  minInr: number;
  modalInr: number;
  maxInr: number;
  unit: string;
  changePct: number;
  mspInr: number | null;
  referenceDate: string;
}

export interface CommodityPriceTrend {
  date: string;
  wheat: number;
  soybean: number;
  cotton: number;
  paddy: number;
  mustard: number;
}
