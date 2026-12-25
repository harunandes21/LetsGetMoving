// key, one, many, width and height in metres seen from the kerb, can it be stacked, can things sit on it
export const ITEMS = [
  ['couch', 'couch', 'couches', 1.95, 0.86, 0, 1], ['mattress', 'mattress', 'mattresses', 0.29, 1.47, 0, 0], ['fridge', 'fridge', 'fridges', 0.8, 1.77, 0, 0],
  ['safe', 'safe', 'safes', 0.72, 1.46, 0, 0], ['dresser', 'dresser', 'dressers', 1.1, 0.92, 0, 1], ['washer', 'washer', 'washers', 0.68, 0.91, 0, 1],
  ['table', 'table', 'tables', 1.3, 0.74, 0, 1], ['tv', 'TV', 'TVs', 1.12, 0.71, 1, 0], ['lamp', 'lamp', 'lamps', 0.42, 1.41, 0, 0],
  ['plant', 'plant', 'plants', 0.5, 0.95, 1, 0], ['boxL', 'big box', 'big boxes', 0.63, 0.49, 1, 1], ['boxS', 'small box', 'small boxes', 0.41, 0.33, 1, 1],
].map(([key, one, many, w, h, stack, base]) => ({ key, one, many, w, h, stack, base }));
