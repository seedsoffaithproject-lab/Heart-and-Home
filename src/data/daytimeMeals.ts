import type { QuickMealKind } from '../types';

export interface QuickMealPreset {
  id: string;
  kind: QuickMealKind;
  title: string;
  prepMinutes: number;
  defaultDays: number;
  stapleIds: string[];
  note: string;
}

export const BREAKFAST_PRESETS: QuickMealPreset[] = [
  {
    id: 'bf-eggs-toast',
    kind: 'breakfast',
    title: 'Scrambled Eggs & Butter',
    prepMinutes: 8,
    defaultDays: 3,
    stapleIds: ['eggs', 'butter'],
    note: 'Pair with toast or fruit',
  },
  {
    id: 'bf-yogurt-bowl',
    kind: 'breakfast',
    title: 'Plain Yogurt Bowl',
    prepMinutes: 5,
    defaultDays: 3,
    stapleIds: ['plain-yogurt'],
    note: 'Top with berries, oats, or honey',
  },
  {
    id: 'bf-breakfast-tortilla',
    kind: 'breakfast',
    title: 'Egg & Cheese Tortilla',
    prepMinutes: 10,
    defaultDays: 2,
    stapleIds: ['eggs', 'cheddar-cheese', 'flour-tortillas'],
    note: 'Great make-ahead wrap',
  },
  {
    id: 'bf-spinach-omelette',
    kind: 'breakfast',
    title: 'Spinach & Cheddar Omelette',
    prepMinutes: 10,
    defaultDays: 2,
    stapleIds: ['eggs', 'spinach', 'cheddar-cheese', 'butter'],
    note: 'Uses up fresh spinach fast',
  },
  {
    id: 'bf-veggie-egg-wrap',
    kind: 'breakfast',
    title: 'Pepper & Spinach Egg Wrap',
    prepMinutes: 12,
    defaultDays: 2,
    stapleIds: ['eggs', 'bell-peppers', 'spinach', 'flour-tortillas'],
    note: 'Easy grab-and-go morning',
  },
  {
    id: 'bf-potato-egg-hash',
    kind: 'breakfast',
    title: 'Crispy Potato & Egg Hash',
    prepMinutes: 20,
    defaultDays: 1,
    stapleIds: ['russet-potatoes', 'eggs', 'yellow-onions', 'bell-peppers'],
    note: 'Weekend skillet favorite',
  },
];

export const LUNCH_PRESETS: QuickMealPreset[] = [
  {
    id: 'ln-chicken-wrap',
    kind: 'lunch',
    title: 'Chicken, Spinach & Cheese Wrap',
    prepMinutes: 10,
    defaultDays: 2,
    stapleIds: ['chicken-breasts', 'spinach', 'cheddar-cheese', 'flour-tortillas'],
    note: 'Quick cold or toasted wrap',
  },
  {
    id: 'ln-bean-quesadilla',
    kind: 'lunch',
    title: 'Black Bean & Cheese Quesadilla',
    prepMinutes: 10,
    defaultDays: 2,
    stapleIds: ['black-beans', 'cheddar-cheese', 'flour-tortillas'],
    note: 'Budget-friendly pan melt',
  },
  {
    id: 'ln-chickpea-bowl',
    kind: 'lunch',
    title: 'Lemon Chickpea & Spinach Bowl',
    prepMinutes: 8,
    defaultDays: 2,
    stapleIds: ['chickpeas', 'spinach', 'lemons'],
    note: 'No-cook fridge lunch',
  },
  {
    id: 'ln-rice-bean-bowl',
    kind: 'lunch',
    title: 'Rice, Black Bean & Corn Bowl',
    prepMinutes: 12,
    defaultDays: 2,
    stapleIds: ['long-grain-rice', 'black-beans', 'frozen-corn', 'cheddar-cheese'],
    note: 'Reuses batch-cooked rice',
  },
  {
    id: 'ln-egg-pepper-wrap',
    kind: 'lunch',
    title: 'Warm Egg & Pepper Wrap',
    prepMinutes: 10,
    defaultDays: 2,
    stapleIds: ['eggs', 'bell-peppers', 'flour-tortillas', 'sour-cream'],
    note: 'Simple hot lunch in minutes',
  },
  {
    id: 'ln-lentil-soup',
    kind: 'lunch',
    title: 'Red Lentil & Carrot Soup',
    prepMinutes: 25,
    defaultDays: 2,
    stapleIds: ['red-lentils', 'carrots', 'vegetable-broth'],
    note: 'Cooks once for easy bowls',
  },
];
