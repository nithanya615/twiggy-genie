export const CITIES = [
  'Bengaluru',
  'Mumbai',
  'Delhi',
  'Hyderabad',
  'Chennai',
  'Pune',
] as const;

export type City = (typeof CITIES)[number];

export const CITY_COORDINATES: Record<City, { lat: number; lng: number; defaultArea: string }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946, defaultArea: 'Indiranagar, Bengaluru' },
  Mumbai: { lat: 19.076, lng: 72.8777, defaultArea: 'Bandra West, Mumbai' },
  Delhi: { lat: 28.6139, lng: 77.209, defaultArea: 'Connaught Place, New Delhi' },
  Hyderabad: { lat: 17.385, lng: 78.4867, defaultArea: 'Jubilee Hills, Hyderabad' },
  Chennai: { lat: 13.0827, lng: 80.2707, defaultArea: 'Adyar, Chennai' },
  Pune: { lat: 18.5204, lng: 73.8567, defaultArea: 'Koregaon Park, Pune' },
};

export const DIETS = ['veg', 'jain', 'eggetarian', 'nonveg'] as const;
export type Diet = (typeof DIETS)[number];

export const VEG_TYPES = ['veg', 'egg', 'nonveg'] as const;
export type VegType = (typeof VEG_TYPES)[number];

export const SPICE_LEVELS = ['mild', 'medium', 'hot'] as const;
export type SpiceLevel = (typeof SPICE_LEVELS)[number];

export const PRICE_BANDS = ['budget', 'moderate', 'premium'] as const;
export type PriceBand = (typeof PRICE_BANDS)[number];

export const ORDER_STATUSES = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
];

export const CANCELLABLE_ORDER_STATUSES: readonly OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
];

export const ORDER_STATUS_PROGRESS: Record<OrderStatus, number> = {
  PLACED: 0,
  ACCEPTED: 0.1,
  PREPARING: 0.25,
  OUT_FOR_DELIVERY: 0.6,
  DELIVERED: 1,
  CANCELLED: 0,
};

export const ORDER_STATUS_SEQUENCE: readonly OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

export const HIGH_VALUE_THRESHOLD_INR = 2000;
export const PICKUP_BUFFER_MINUTES = 3;
export const MINUTES_PER_KM = 2.5;
export const CONFIRMATION_TTL_MINUTES = 10;

export const CANONICAL_ALLERGENS = [
  'peanut',
  'dairy',
  'soy',
  'gluten',
  'shellfish',
  'tree_nut',
  'egg',
  'sesame',
  'fish',
  'mustard',
] as const;
export type CanonicalAllergen = (typeof CANONICAL_ALLERGENS)[number];

export const ALLERGEN_ALIAS_MAP: Record<string, CanonicalAllergen> = {
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  moongphali: 'peanut',
  dairy: 'dairy',
  milk: 'dairy',
  butter: 'dairy',
  ghee: 'dairy',
  cheese: 'dairy',
  paneer: 'dairy',
  cream: 'dairy',
  curd: 'dairy',
  yogurt: 'dairy',
  yoghurt: 'dairy',
  lactose: 'dairy',
  whey: 'dairy',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  soybeans: 'soy',
  tofu: 'soy',
  edamame: 'soy',
  gluten: 'gluten',
  wheat: 'gluten',
  maida: 'gluten',
  atta: 'gluten',
  barley: 'gluten',
  rye: 'gluten',
  semolina: 'gluten',
  rava: 'gluten',
  sooji: 'gluten',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  mussel: 'shellfish',
  mussels: 'shellfish',
  oyster: 'shellfish',
  squid: 'shellfish',
  tree_nut: 'tree_nut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  treenut: 'tree_nut',
  cashew: 'tree_nut',
  cashews: 'tree_nut',
  almond: 'tree_nut',
  almonds: 'tree_nut',
  pistachio: 'tree_nut',
  pistachios: 'tree_nut',
  walnut: 'tree_nut',
  walnuts: 'tree_nut',
  hazelnut: 'tree_nut',
  kaju: 'tree_nut',
  badam: 'tree_nut',
  egg: 'egg',
  eggs: 'egg',
  anda: 'egg',
  sesame: 'sesame',
  til: 'sesame',
  tahini: 'sesame',
  fish: 'fish',
  salmon: 'fish',
  pomfret: 'fish',
  kingfish: 'fish',
  mustard: 'mustard',
  rai: 'mustard',
  sarso: 'mustard',
};

export const CROSS_CONTAMINATION_NOTICE =
  'Kitchen metadata is screened deterministically against your saved profile, but kitchens may handle multiple ingredients. Dishes cannot be medically guaranteed allergen-free.';
