export const COSTING_METHODS = ["FIFO", "WEIGHTED_AVERAGE"] as const;
export type CostingMethodName = (typeof COSTING_METHODS)[number];

export const STOCK_MOVEMENT_TYPES = ["RECEIPT", "ISSUE"] as const;
export type StockMovementTypeName = (typeof STOCK_MOVEMENT_TYPES)[number];
