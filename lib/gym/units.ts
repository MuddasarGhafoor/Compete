/** Weights are stored in kilograms and shown in the unit someone picked. */
export type Units = "kg" | "lb";

const POUNDS = 2.2046226;

export const isUnits = (value: unknown): value is Units => value === "kg" || value === "lb";
export const fromKg = (kg: number, units: Units) => Math.round((units === "lb" ? kg * POUNDS : kg) * 10) / 10;
/** Kept precise, so 150 lb is still 150 lb the next time it's shown. */
export const toKg = (value: number, units: Units) => Math.round((units === "lb" ? value / POUNDS : value) * 1000) / 1000;
export const formatWeight = (kg: number, units: Units) => `${fromKg(kg, units)} ${units}`;
