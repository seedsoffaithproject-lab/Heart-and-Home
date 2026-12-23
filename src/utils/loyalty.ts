export interface LoyaltyProgramInfo {
  id: 'pc-optimum' | 'scene-plus';
  label: string;
  shortLabel: string;
  bgClass: string;
  textClass: string;
}

const PC_OPTIMUM_STORES = new Set([
  'no frills',
  'zehrs',
  'shoppers drug mart',
  'loblaws',
  'real canadian superstore',
  'superstore',
  'your independent grocer',
  'independent',
  'fortinos',
  'maxi',
  'valu-mart',
]);

const SCENE_PLUS_STORES = new Set([
  'sobeys',
  'freshco',
  'safeway',
  'foodland',
  'iga',
]);

export function getStoreLoyaltyProgram(
  storeName?: string | null
): LoyaltyProgramInfo | null {
  if (!storeName) return null;
  const normalized = storeName.trim().toLowerCase();
  if (!normalized) return null;

  if (
    PC_OPTIMUM_STORES.has(normalized) ||
    normalized.includes('no frills') ||
    normalized.includes('zehrs') ||
    normalized.includes('shoppers') ||
    normalized.includes('loblaws') ||
    normalized.includes('superstore')
  ) {
    return {
      id: 'pc-optimum',
      label: 'PC Optimum',
      shortLabel: 'PC Opt',
      bgClass: 'bg-[#F3E5CF]',
      textClass: 'text-[#5C431E]',
    };
  }

  if (
    SCENE_PLUS_STORES.has(normalized) ||
    normalized.includes('sobeys') ||
    normalized.includes('freshco')
  ) {
    return {
      id: 'scene-plus',
      label: 'Scene+',
      shortLabel: 'Scene+',
      bgClass: 'bg-[#E6EDE7]',
      textClass: 'text-[#2F4234]',
    };
  }

  return null;
}
