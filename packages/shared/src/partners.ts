export const PARTNER_TYPES = ["CUSTOMER", "VENDOR", "BOTH"] as const;
export type PartnerTypeName = (typeof PARTNER_TYPES)[number];
