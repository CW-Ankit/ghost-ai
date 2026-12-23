/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as ai from "../ai.js";
import type * as aiModels from "../aiModels.js";
import type * as beta from "../beta.js";
import type * as crons from "../crons.js";
import type * as http from "../http.js";
import type * as lib_access from "../lib/access.js";
import type * as lib_canvasGraph from "../lib/canvasGraph.js";
import type * as lib_canvasSnapshot from "../lib/canvasSnapshot.js";
import type * as lib_claims from "../lib/claims.js";
import type * as lib_plans from "../lib/plans.js";
import type * as lib_specTemplates from "../lib/specTemplates.js";
import type * as lib_templateValidators from "../lib/templateValidators.js";
import type * as model_aiOffline from "../model/aiOffline.js";
import type * as model_aiPipeline from "../model/aiPipeline.js";
import type * as model_aiToolSchemas from "../model/aiToolSchemas.js";
import type * as model_aiTools from "../model/aiTools.js";
import type * as model_cloudflareCatalog from "../model/cloudflareCatalog.js";
import type * as model_projects from "../model/projects.js";
import type * as notifications from "../notifications.js";
import type * as orgInvites from "../orgInvites.js";
import type * as presence from "../presence.js";
import type * as projects from "../projects.js";
import type * as specs from "../specs.js";
import type * as taskRuns from "../taskRuns.js";
import type * as templates from "../templates.js";
import type * as usageQuotas from "../usageQuotas.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  ai: typeof ai;
  aiModels: typeof aiModels;
  beta: typeof beta;
  crons: typeof crons;
  http: typeof http;
  "lib/access": typeof lib_access;
  "lib/canvasGraph": typeof lib_canvasGraph;
  "lib/canvasSnapshot": typeof lib_canvasSnapshot;
  "lib/claims": typeof lib_claims;
  "lib/plans": typeof lib_plans;
  "lib/specTemplates": typeof lib_specTemplates;
  "lib/templateValidators": typeof lib_templateValidators;
  "model/aiOffline": typeof model_aiOffline;
  "model/aiPipeline": typeof model_aiPipeline;
  "model/aiToolSchemas": typeof model_aiToolSchemas;
  "model/aiTools": typeof model_aiTools;
  "model/cloudflareCatalog": typeof model_cloudflareCatalog;
  "model/projects": typeof model_projects;
  notifications: typeof notifications;
  orgInvites: typeof orgInvites;
  presence: typeof presence;
  projects: typeof projects;
  specs: typeof specs;
  taskRuns: typeof taskRuns;
  templates: typeof templates;
  usageQuotas: typeof usageQuotas;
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
