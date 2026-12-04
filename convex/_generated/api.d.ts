/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as clRegistrations from "../clRegistrations.js";
import type * as contact from "../contact.js";
import type * as culturalRegistrations from "../culturalRegistrations.js";
import type * as esportsRegistrations from "../esportsRegistrations.js";
import type * as ewaste from "../ewaste.js";
import type * as lib_prncCodes from "../lib/prncCodes.js";
import type * as newsletter from "../newsletter.js";
import type * as polls from "../polls.js";
import type * as popups from "../popups.js";
import type * as prncCodes from "../prncCodes.js";
import type * as registration from "../registration.js";
import type * as registrationValidators from "../registrationValidators.js";
import type * as sonyRegistrations from "../sonyRegistrations.js";
import type * as technicalEventNames from "../technicalEventNames.js";
import type * as technicalRegistrations from "../technicalRegistrations.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  clRegistrations: typeof clRegistrations;
  contact: typeof contact;
  culturalRegistrations: typeof culturalRegistrations;
  esportsRegistrations: typeof esportsRegistrations;
  ewaste: typeof ewaste;
  "lib/prncCodes": typeof lib_prncCodes;
  newsletter: typeof newsletter;
  polls: typeof polls;
  popups: typeof popups;
  prncCodes: typeof prncCodes;
  registration: typeof registration;
  registrationValidators: typeof registrationValidators;
  sonyRegistrations: typeof sonyRegistrations;
  technicalEventNames: typeof technicalEventNames;
  technicalRegistrations: typeof technicalRegistrations;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
