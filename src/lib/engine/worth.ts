/**
 * Fields worth ending in on a day off. Any field can be passed through, but nobody who likes
 * camping wants to be sent to a meeting recorder, a car rental or a food delivery brand.
 */
const NOT_A_TREAT = [
  "software-ai-", "software-productivity-", "software-social-", "software-lifestyle-", "software-entertainment-", "software-education-lms", "software-education-study", "software-creative-uidesign",
  "digital-identities", "digital-nfts", "orgs-",
  "people-business", "people-educators", "people-health", "people-science",
  "concepts-business", "concepts-career", "animals-horses", "animals-farm", "content-news", "content-online", "content-books-business",
  "products-electronics-", "products-health-", "products-pets-", "products-home-", "products-office-desk", "products-fashion-", "products-books", "products-vehicles-", "products-sports-", "services-fitness-gyms", "products-baby-educational",
  "services-pets-", "services-travel-", "services-education-coding", "services-education-online", "places-study-cafes",
];
export const worthATry = (field: string) => !NOT_A_TREAT.some((p) => field.startsWith(p));

/** Names ranked in this many fields (shops, platforms) join anything to anything, so they explain nothing. */
export const EVERYWHERE = 4;
