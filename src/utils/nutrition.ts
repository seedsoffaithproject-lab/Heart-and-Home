import type { NutritionInfo, Recipe } from '../types';

/**
 * Rough per-serving macro estimates per catalog food staple.
 * Used as a helpful fallback for custom, linked, or kitchen-built recipes
 * that do not include explicit nutritionPerServing values.
 */
const STAPLE_NUTRITION_PER_SERVING: Record<string, NutritionInfo> = {
  'yellow-onions': { calories: 16, proteinG: 0.4, carbsG: 3.7, fatG: 0, fiberG: 0.7, sodiumMg: 2 },
  carrots: { calories: 25, proteinG: 0.6, carbsG: 6, fatG: 0.1, fiberG: 1.7, sodiumMg: 42 },
  celery: { calories: 8, proteinG: 0.4, carbsG: 1.5, fatG: 0.1, fiberG: 0.8, sodiumMg: 40 },
  'green-cabbage': { calories: 20, proteinG: 1, carbsG: 4.5, fatG: 0.1, fiberG: 2, sodiumMg: 14 },
  'russet-potatoes': { calories: 120, proteinG: 3, carbsG: 27, fatG: 0.2, fiberG: 2.5, sodiumMg: 10 },
  garlic: { calories: 5, proteinG: 0.2, carbsG: 1, fatG: 0, fiberG: 0.1, sodiumMg: 1 },
  spinach: { calories: 10, proteinG: 1.2, carbsG: 1.5, fatG: 0.1, fiberG: 0.9, sodiumMg: 30 },
  'bell-peppers': { calories: 18, proteinG: 0.6, carbsG: 4, fatG: 0.2, fiberG: 1.2, sodiumMg: 3 },
  lemons: { calories: 5, proteinG: 0.2, carbsG: 1.5, fatG: 0, fiberG: 0.4, sodiumMg: 1 },
  'extra-firm-tofu': { calories: 110, proteinG: 12, carbsG: 2.5, fatG: 6, fiberG: 1.2, sodiumMg: 12 },
  eggs: { calories: 110, proteinG: 9, carbsG: 0.6, fatG: 7.5, fiberG: 0, sodiumMg: 105 },
  milk: { calories: 30, proteinG: 2, carbsG: 3, fatG: 1.2, fiberG: 0, sodiumMg: 25 },
  butter: { calories: 75, proteinG: 0.1, carbsG: 0, fatG: 8.5, fiberG: 0, sodiumMg: 60 },
  'cheddar-cheese': { calories: 115, proteinG: 7, carbsG: 0.6, fatG: 9.5, fiberG: 0, sodiumMg: 180 },
  'plain-yogurt': { calories: 35, proteinG: 4, carbsG: 2, fatG: 1, fiberG: 0, sodiumMg: 20 },
  'sour-cream': { calories: 60, proteinG: 0.7, carbsG: 1.3, fatG: 5.5, fiberG: 0, sodiumMg: 15 },
  'chicken-thighs': { calories: 210, proteinG: 23, carbsG: 0, fatG: 12, fiberG: 0, sodiumMg: 95 },
  'chicken-drumsticks': { calories: 215, proteinG: 24, carbsG: 0, fatG: 12, fiberG: 0, sodiumMg: 110 },
  'ground-beef': { calories: 250, proteinG: 21, carbsG: 0, fatG: 18, fiberG: 0, sodiumMg: 75 },
  'chicken-breasts': { calories: 195, proteinG: 30, carbsG: 0, fatG: 6.5, fiberG: 0, sodiumMg: 85 },
  'mild-sausages': { calories: 260, proteinG: 15, carbsG: 2, fatG: 21, fiberG: 0, sodiumMg: 540 },
  'long-grain-rice': { calories: 180, proteinG: 3.5, carbsG: 39, fatG: 0.4, fiberG: 0.6, sodiumMg: 5 },
  'spaghetti-pasta': { calories: 210, proteinG: 7.5, carbsG: 42, fatG: 1.1, fiberG: 2.5, sodiumMg: 5 },
  'black-beans': { calories: 110, proteinG: 7, carbsG: 20, fatG: 0.5, fiberG: 6, sodiumMg: 190 },
  chickpeas: { calories: 120, proteinG: 6.5, carbsG: 20, fatG: 2, fiberG: 5.5, sodiumMg: 170 },
  'red-lentils': { calories: 165, proteinG: 12, carbsG: 28, fatG: 0.5, fiberG: 7, sodiumMg: 5 },
  'diced-tomatoes': { calories: 35, proteinG: 1.5, carbsG: 7, fatG: 0.2, fiberG: 2, sodiumMg: 210 },
  'vegetable-broth': { calories: 15, proteinG: 0.5, carbsG: 3, fatG: 0, fiberG: 0, sodiumMg: 420 },
  'flour-tortillas': { calories: 160, proteinG: 4.5, carbsG: 27, fatG: 4, fiberG: 1.5, sodiumMg: 360 },
  'corn-tortillas': { calories: 120, proteinG: 3, carbsG: 25, fatG: 1.5, fiberG: 3, sodiumMg: 25 },
  'tortilla-chips': { calories: 140, proteinG: 2, carbsG: 19, fatG: 6.5, fiberG: 1.5, sodiumMg: 115 },
  'frozen-peas': { calories: 60, proteinG: 4, carbsG: 11, fatG: 0.3, fiberG: 3.5, sodiumMg: 75 },
  'frozen-mixed-veg': { calories: 55, proteinG: 2.5, carbsG: 11, fatG: 0.3, fiberG: 3, sodiumMg: 35 },
  'frozen-corn': { calories: 65, proteinG: 2, carbsG: 15, fatG: 0.7, fiberG: 1.8, sodiumMg: 10 },
  'frozen-broccoli': { calories: 30, proteinG: 2.5, carbsG: 5, fatG: 0.3, fiberG: 2.5, sodiumMg: 20 },
};

export interface ResolvedNutrition {
  info: NutritionInfo;
  isCatalogEstimate: boolean;
}

export function getRecipeNutritionPerServing(
  recipe: Recipe
): ResolvedNutrition | null {
  if (recipe.nutritionPerServing) {
    return {
      info: recipe.nutritionPerServing,
      isCatalogEstimate: false,
    };
  }

  let matchedCount = 0;
  const total: NutritionInfo = {
    calories: 0,
    proteinG: 0,
    carbsG: 0,
    fatG: 0,
    fiberG: 0,
    sodiumMg: 0,
  };

  for (const stapleId of recipe.stapleIds) {
    const entry = STAPLE_NUTRITION_PER_SERVING[stapleId];
    if (!entry) continue;
    matchedCount += 1;
    total.calories += entry.calories;
    total.proteinG += entry.proteinG;
    total.carbsG += entry.carbsG;
    total.fatG += entry.fatG;
    total.fiberG += entry.fiberG;
    total.sodiumMg += entry.sodiumMg;
  }

  if (matchedCount === 0) return null;

  // Include a modest allowance for cooking oil/salt when estimating from staple IDs
  const scale = recipe.servings > 0 ? Math.min(1.15, Math.max(0.75, 4 / recipe.servings)) : 1;
  return {
    info: {
      calories: Math.round((total.calories * scale + 35) / 5) * 5,
      proteinG: Math.round(total.proteinG * scale),
      carbsG: Math.round(total.carbsG * scale),
      fatG: Math.round(total.fatG * scale + 3),
      fiberG: Math.round(total.fiberG * scale),
      sodiumMg: Math.round((total.sodiumMg * scale + 150) / 10) * 10,
    },
    isCatalogEstimate: true,
  };
}

export interface RecipeTimeBreakdown {
  activePrepMinutes: number;
  cookMinutes: number | null;
  totalMinutes: number;
  shortLabel: string;
}

export function getRecipeTimeBreakdown(recipe: Recipe): RecipeTimeBreakdown {
  if (
    typeof recipe.activePrepMinutes === 'number' &&
    recipe.activePrepMinutes > 0 &&
    typeof recipe.cookMinutes === 'number' &&
    recipe.cookMinutes >= 0
  ) {
    const total = recipe.activePrepMinutes + recipe.cookMinutes;
    return {
      activePrepMinutes: recipe.activePrepMinutes,
      cookMinutes: recipe.cookMinutes,
      totalMinutes: total,
      shortLabel:
        recipe.cookMinutes > 0
          ? `Prep ${recipe.activePrepMinutes} min · Cook ${recipe.cookMinutes} min`
          : `Prep ${recipe.activePrepMinutes} min`,
    };
  }

  return {
    activePrepMinutes: recipe.prepMinutes,
    cookMinutes: null,
    totalMinutes: recipe.prepMinutes,
    shortLabel: `Prep ${recipe.prepMinutes} min`,
  };
}
