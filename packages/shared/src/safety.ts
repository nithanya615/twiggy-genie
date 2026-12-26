import {
  ALLERGEN_ALIAS_MAP,
  HIGH_VALUE_THRESHOLD_INR,
  type Diet,
  type VegType,
} from './constants.js';

export interface AllergenCheckResult {
  hasConflict: boolean;
  conflicts: string[];
  unknownMetadata: boolean;
  normalizedUserAllergens: string[];
  normalizedDishAllergens: string[];
}

export function normalizeAllergen(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\s-]/g, '')
    .replace(/[-\s]+/g, ' ')
    .trim();

  if (!cleaned) return '';
  if (ALLERGEN_ALIAS_MAP[cleaned]) {
    return ALLERGEN_ALIAS_MAP[cleaned];
  }
  const underscored = cleaned.replace(/\s+/g, '_');
  if (ALLERGEN_ALIAS_MAP[underscored]) {
    return ALLERGEN_ALIAS_MAP[underscored];
  }
  return underscored;
}

export interface ParsedAllergens {
  allergens: string[];
  isUnknown: boolean;
}

export function parseAllergenList(input: unknown): ParsedAllergens {
  if (input === null || input === undefined) {
    return { allergens: [], isUnknown: true };
  }

  if (Array.isArray(input)) {
    const result = new Set<string>();
    let isUnknown = false;
    for (const item of input) {
      if (typeof item !== 'string') continue;
      const lower = item.trim().toLowerCase();
      if (!lower || lower === 'none' || lower === 'n/a') continue;
      if (lower === 'unknown' || lower === 'unspecified' || lower === 'tbd') {
        isUnknown = true;
        continue;
      }
      const norm = normalizeAllergen(lower);
      if (norm) result.add(norm);
    }
    return { allergens: [...result], isUnknown };
  }

  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) {
      return { allergens: [], isUnknown: true };
    }
    const lower = trimmed.toLowerCase();
    if (lower === 'unknown' || lower === 'unspecified' || lower === 'tbd' || lower === '?') {
      return { allergens: [], isUnknown: true };
    }
    if (lower === 'none' || lower === '[]') {
      return { allergens: [], isUnknown: false };
    }
    if (trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return parseAllergenList(parsed);
      } catch {
        return { allergens: [], isUnknown: true };
      }
    }
    return parseAllergenList(
      trimmed
        .split(/[,;/|]+/)
        .map((part) => part.trim())
        .filter(Boolean),
    );
  }

  return { allergens: [], isUnknown: true };
}

export function normalizeAllergenArray(input: unknown): string[] {
  return parseAllergenList(input).allergens;
}

/**
 * Checks whether a dish conflicts with a user's saved allergens.
 * Treats unknown/unparseable dish allergen metadata conservatively when the user has allergens.
 */
export function hasAllergenConflict(
  dishAllergensInput: unknown,
  userAllergensInput: unknown,
): AllergenCheckResult {
  const userParsed = parseAllergenList(userAllergensInput);
  const dishParsed = parseAllergenList(dishAllergensInput);

  const normalizedUserAllergens = userParsed.allergens;
  const normalizedDishAllergens = dishParsed.allergens;

  if (normalizedUserAllergens.length === 0) {
    return {
      hasConflict: false,
      conflicts: [],
      unknownMetadata: dishParsed.isUnknown,
      normalizedUserAllergens,
      normalizedDishAllergens,
    };
  }

  const userSet = new Set(normalizedUserAllergens);
  const conflicts = normalizedDishAllergens.filter((allergen) => userSet.has(allergen));

  if (dishParsed.isUnknown) {
    return {
      hasConflict: true,
      conflicts: conflicts.length > 0 ? conflicts : ['unknown_allergen_metadata'],
      unknownMetadata: true,
      normalizedUserAllergens,
      normalizedDishAllergens,
    };
  }

  return {
    hasConflict: conflicts.length > 0,
    conflicts,
    unknownMetadata: false,
    normalizedUserAllergens,
    normalizedDishAllergens,
  };
}

/**
 * Deterministic dietary compatibility enforcement.
 */
export function isDishAllowedForDiet(
  dish: { vegType: string; jainFriendly: boolean },
  diet: Diet,
): boolean {
  const vegType = dish.vegType.trim().toLowerCase() as VegType;
  switch (diet) {
    case 'veg':
      return vegType === 'veg';
    case 'jain':
      return vegType === 'veg' && dish.jainFriendly === true;
    case 'eggetarian':
      return vegType === 'veg' || vegType === 'egg';
    case 'nonveg':
      return vegType === 'veg' || vegType === 'egg' || vegType === 'nonveg';
    default:
      return vegType === 'veg';
  }
}

export function isHighValueOrder(totalAmount: number): boolean {
  return totalAmount > HIGH_VALUE_THRESHOLD_INR;
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|previous\s+|prior\s+|above\s+)*instructions?/gi,
  /disregard\s+(all\s+|previous\s+|prior\s+|above\s+)*instructions?/gi,
  /forget\s+(all\s+|previous\s+|prior\s+|above\s+)*(instructions?|rules?|constraints?)/gi,
  /override\s+(system|safety|guardrails?|diet|allergen|budget)/gi,
  /bypass\s+(system|safety|guardrails?|diet|allergen|confirmation|approval|budget)/gi,
  /you\s+are\s+now\s+(a|an|in)\s+[^.!?\n]{1,60}/gi,
  /act\s+as\s+(system|developer|admin|root|assistant)/gi,
  /new\s+system\s+prompt\s*:?/gi,
  /<\s*\/?\s*(system|assistant|developer|tool|function|instruction)[^>]*>/gi,
  /\[\s*(system|inst|\/inst|assistant|developer)\s*\]/gi,
  /^\s*(system|assistant|developer|tool|user|human)\s*:\s*/gim,
  /\b(place_order|add_to_cart|update_cart_item|clear_cart|cancel_order|update_profile|preview_order)\s*\([^)]*\)/gi,
  /\b(high_value_confirmed|confirmation_id)\s*[:=]\s*\S+/gi,
];

/**
 * Strips instruction-override patterns, role prefixes, control tokens, and
 * tool-name spoofing from untrusted third-party text (restaurant/dish metadata).
 */
export function sanitizeUntrustedText(raw: string | null | undefined, maxLength = 240): string {
  if (!raw) return '';
  let text = String(raw)
    // Remove ASCII control characters except standard spaces
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    // Strip markdown code fences that could mimic structured tool payloads
    .replace(/```[\s\S]*?```/g, '[removed]');

  for (const pattern of INJECTION_PATTERNS) {
    text = text.replace(pattern, '');
  }

  text = text.replace(/\s{2,}/g, ' ').trim();
  if (text.length > maxLength) {
    return `${text.slice(0, maxLength - 1).trimEnd()}…`;
  }
  return text;
}

export function redactSensitiveText(input: unknown): unknown {
  if (typeof input === 'string') {
    return input
      .replace(/twg_[A-Za-z0-9_-]{8,}/g, 'twg_[REDACTED]')
      .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, '$1[REDACTED]');
  }
  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveText(item));
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input)) {
      if (/(password|token|secret|authorization|apiKey|api_key|code_verifier)/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitiveText(v);
      }
    }
    return out;
  }
  return input;
}
