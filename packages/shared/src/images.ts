/**
 * Distinct curated Unsplash/Pexels photography helpers for restaurants vs. dishes.
 * Kept separated so restaurant hero banners and dish thumbnails always look distinct.
 */

const RESTAURANT_IMAGE_POOL: Record<string, string[]> = {
  'south indian': [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=900&q=80',
  ],
  'north indian': [
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80',
  ],
  biryani: [
    'https://images.unsplash.com/photo-1544148103-0773bf10d330?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1559339352-11d035aa65de?auto=format&fit=crop&w=900&q=80',
  ],
  coastal: [
    'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1537047902294-62a40c20a6ae?auto=format&fit=crop&w=900&q=80',
  ],
  gujarati: [
    'https://images.unsplash.com/photo-1466978913421-dad2ebd01d17?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=900&q=80',
  ],
  rajasthani: [
    'https://images.unsplash.com/photo-1592861956120-e524fc739696?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1528605248644-14dd04022da1?auto=format&fit=crop&w=900&q=80',
  ],
  'indo-chinese': [
    'https://images.unsplash.com/photo-1552566626-52f8b828add9?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1554118811-1e0d58224f24?auto=format&fit=crop&w=900&q=80',
  ],
  'street food': [
    'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1476224203421-9ac39bcb3327?auto=format&fit=crop&w=900&q=80',
  ],
  maharashtrian: [
    'https://images.unsplash.com/photo-1424847651672-bf20a4b0982b?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
  ],
  default: [
    'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1514933651103-005eec06c04b?auto=format&fit=crop&w=900&q=80',
  ],
};

const DISH_IMAGE_BY_KEYWORD: Array<{ match: RegExp; urls: string[] }> = [
  {
    match: /biryani|pulao|rice bowl|jeera rice|fried rice/i,
    urls: [
      'https://images.unsplash.com/photo-1563379091339-03b21ab4a4f8?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1589302168068-964664d93dc0?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /dosa|uttapam|idli|vada|appam|pongal/i,
    urls: [
      'https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /paneer|tikka masala|kadai|makhani|palak|dal|chole|rajma|curry|korma|gravy/i,
    urls: [
      'https://images.unsplash.com/photo-1631452180519-c014fe946bc7?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /naan|roti|paratha|kulcha|bhature|chapati|bread|thepla/i,
    urls: [
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /tandoor|kebab|tikka|chicken|mutton|lamb|prawn|fish|egg/i,
    urls: [
      'https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1603894584373-5ac82b2ae398?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /noodle|manchurian|momos|hakka|chili|chilli|schezwan|gobi/i,
    urls: [
      'https://images.unsplash.com/photo-1585032226651-759b368d7246?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1625220194771-7ebdea0b70b9?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /chaat|samosa|pav|vada pav|bhel|pani puri|sev|dhokla|khandvi|misal|poha|kachori/i,
    urls: [
      'https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1601050690597-df0568f70950?auto=format&fit=crop&w=720&q=80',
    ],
  },
  {
    match: /gulab|jamun|rasmalai|kulfi|halwa|payasam|kheer|lassi|chai|coffee|shake|brownie|dessert/i,
    urls: [
      'https://images.unsplash.com/photo-1551024709-8f23befc6f87?auto=format&fit=crop&w=720&q=80',
      'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?auto=format&fit=crop&w=720&q=80',
    ],
  },
];

const FALLBACK_DISH_URLS = [
  'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=720&q=80',
  'https://images.unsplash.com/photo-1546833999-b9f581a1996d?auto=format&fit=crop&w=720&q=80',
  'https://images.unsplash.com/photo-1565557623262-b51c2513a641?auto=format&fit=crop&w=720&q=80',
];

function deterministicHash(seed: string): number {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function getRestaurantImageUrl(cuisine: string, id: string): string {
  const key = cuisine.trim().toLowerCase();
  const matchedKey = Object.keys(RESTAURANT_IMAGE_POOL).find(
    (poolKey) => poolKey !== 'default' && key.includes(poolKey),
  );
  const pool = RESTAURANT_IMAGE_POOL[matchedKey ?? 'default'] ?? RESTAURANT_IMAGE_POOL.default!;
  return pool[deterministicHash(`${id}:${cuisine}`) % pool.length]!;
}

export function getDishImageUrl(dishName: string, id: string, cuisine?: string): string {
  const target = `${dishName} ${cuisine ?? ''}`;
  for (const entry of DISH_IMAGE_BY_KEYWORD) {
    if (entry.match.test(target)) {
      return entry.urls[deterministicHash(`${id}:${dishName}`) % entry.urls.length]!;
    }
  }
  return FALLBACK_DISH_URLS[deterministicHash(`${id}:${dishName}`) % FALLBACK_DISH_URLS.length]!;
}
