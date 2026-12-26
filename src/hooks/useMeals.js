import { useState, useCallback, useMemo } from 'react';
import useLocalStorage from './useLocalStorage';
import { toDateStr, getWeekStart, addDays, genId } from '../utils/dates';

export const DAYS = [
  'Saturday',
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
];

export default function useMeals() {
  const [recipes, setRecipes] = useLocalStorage('recipes', []);
  const [mealPlans, setMealPlans] = useLocalStorage('mealPlans', {});
  const [groceryOverrides, setGroceryOverrides] = useLocalStorage(
    'groceryOverrides',
    {},
  );
  const [currentWeek, setCurrentWeek] = useState(() => getWeekStart());

  const weekKey = toDateStr(currentWeek);
  const plan = mealPlans[weekKey] || {};

  const navigateWeek = useCallback((dir) => {
    setCurrentWeek((prev) => addDays(prev, dir * 7));
  }, []);

  const addRecipe = useCallback(
    (name, ingredients, tags) => {
      setRecipes((prev) => [
        ...prev,
        { id: genId(), name, ingredients, tags: tags || {} },
      ]);
    },
    [setRecipes],
  );

  const updateRecipe = useCallback(
    (id, name, ingredients, tags) => {
      setRecipes((prev) =>
        prev.map((r) => (r.id === id ? { ...r, name, ingredients, tags: tags || {} } : r)),
      );
    },
    [setRecipes],
  );

  const removeRecipe = useCallback(
    (id) => {
      setRecipes((prev) => prev.filter((r) => r.id !== id));
    },
    [setRecipes],
  );

  const assignMeal = useCallback(
    (day, slot, recipeId) => {
      setMealPlans((prev) => ({
        ...prev,
        [weekKey]: {
          ...prev[weekKey],
          [day]: { ...(prev[weekKey]?.[day] || {}), [slot]: recipeId },
        },
      }));
    },
    [setMealPlans, weekKey],
  );

  const clearMeal = useCallback(
    (day, slot) => {
      setMealPlans((prev) => ({
        ...prev,
        [weekKey]: {
          ...prev[weekKey],
          [day]: { ...(prev[weekKey]?.[day] || {}), [slot]: null },
        },
      }));
    },
    [setMealPlans, weekKey],
  );

  const groceryList = useMemo(() => {
    const ingredients = {};
    for (const day of DAYS) {
      for (const slot of ['lunch', 'dinner']) {
        const recipeId = plan[day]?.[slot];
        if (!recipeId) continue;
        const recipe = recipes.find((r) => r.id === recipeId);
        if (!recipe) continue;
        for (const ing of recipe.ingredients) {
          const key = ing.name.toLowerCase();
          if (!ingredients[key]) {
            ingredients[key] = { id: `ing:${key}`, name: ing.name, qty: ing.qty, unit: ing.unit };
          }
        }
      }
    }
    const overrides = groceryOverrides[weekKey] || {
      removed: [],
      added: [],
    };
    const items = Object.values(ingredients).filter(
      (i) => !overrides.removed.includes(i.name.toLowerCase()),
    );
    const order = overrides.order || [];
    const rank = (item) => {
      const i = order.indexOf(item.id);
      return i === -1 ? order.length : i; // new items go last
    };
    return [...items, ...(overrides.added || [])].sort((a, b) => rank(a) - rank(b));
  }, [plan, recipes, groceryOverrides, weekKey]);

  const removeGroceryItem = useCallback(
    (name) => {
      setGroceryOverrides((prev) => {
        const current = prev[weekKey] || { removed: [], added: [] };
        return {
          ...prev,
          [weekKey]: {
            ...current,
            removed: [...current.removed, name.toLowerCase()],
            added: current.added.filter(
              (item) => item.name.toLowerCase() !== name.toLowerCase(),
            ),
          },
        };
      });
    },
    [setGroceryOverrides, weekKey],
  );

  const addGroceryItem = useCallback(
    (name) => {
      setGroceryOverrides((prev) => ({
        ...prev,
        [weekKey]: {
          ...prev[weekKey],
          removed: prev[weekKey]?.removed || [],
          added: [
            ...(prev[weekKey]?.added || []),
            { id: genId(), name, qty: '', unit: '' },
          ],
        },
      }));
    },
    [setGroceryOverrides, weekKey],
  );

  const reorderGroceryItems = useCallback(
    (order) => {
      setGroceryOverrides((prev) => ({
        ...prev,
        [weekKey]: { removed: [], added: [], ...prev[weekKey], order },
      }));
    },
    [setGroceryOverrides, weekKey],
  );

  return {
    recipes,
    currentWeek,
    weekKey,
    plan,
    groceryList,
    navigateWeek,
    addRecipe,
    updateRecipe,
    removeRecipe,
    assignMeal,
    clearMeal,
    removeGroceryItem,
    addGroceryItem,
    reorderGroceryItems,
  };
}
