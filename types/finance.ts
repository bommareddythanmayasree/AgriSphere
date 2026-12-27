export type LedgerType = "expense" | "revenue";

export type ExpenseCategory =
  | "Seeds"
  | "Fertilizers"
  | "Crop Protection"
  | "Labour"
  | "Irrigation & Power"
  | "Machinery & Fuel"
  | "Transport & Storage"
  | "Crop Sale"
  | "Subsidy / Grant"
  | "Other";

export interface LedgerEntry {
  id: string;
  farmId: string;
  date: string; // ISO date
  type: LedgerType;
  category: ExpenseCategory;
  description: string;
  crop?: string;
  amountInr: number;
  paymentMode: "UPI" | "Cash" | "Bank Transfer" | "KCC";
  isSample?: boolean;
}

export interface CreateLedgerInput {
  farmId: string;
  date: string;
  type: LedgerType;
  category: ExpenseCategory;
  description: string;
  crop?: string;
  amountInr: number;
  paymentMode: LedgerEntry["paymentMode"];
}
