/**
 * What is drawn over what. MapKit picks any order for markers that have the
 * same number. A marker must keep its number: changing it crashed the app.
 */
export const LAYER = { arrow: 1, stop: 2, bus: 3, pending: 4 } as const
