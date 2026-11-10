import type { StudioRole } from "./types";

/**
 * Studio permission matrix. Editing content, approving it, publishing it and managing spend are
 * deliberately separate capabilities. Enforced server-side in service.ts on every mutation.
 */
export const CAPABILITIES = [
  "view",
  "create_campaign",
  "edit_content",
  "render",
  "submit_review",
  "approve",
  "publish",
  "manage_spend",
  "manage_brand",
  "manage_assets",
  "approve_consent",
  "manage_members",
] as const;
export type Capability = (typeof CAPABILITIES)[number];

const MATRIX: Record<StudioRole, readonly Capability[]> = {
  owner: CAPABILITIES,
  admin: ["view", "create_campaign", "edit_content", "render", "submit_review", "approve", "publish", "manage_spend", "manage_brand", "manage_assets", "approve_consent"],
  editor: ["view", "create_campaign", "edit_content", "render", "submit_review", "manage_assets"],
  reviewer: ["view", "approve"],
  viewer: ["view"],
};

export function can(role: StudioRole | null | undefined, cap: Capability): boolean {
  return !!role && MATRIX[role].includes(cap);
}

export class StudioForbidden extends Error {
  constructor(public cap: Capability) {
    super(`forbidden: ${cap}`);
  }
}

export function assertCan(role: StudioRole | null | undefined, cap: Capability) {
  if (!can(role, cap)) throw new StudioForbidden(cap);
}

/** Map platform roles to a default studio role. Students and parents never get studio access. */
export function defaultStudioRole(platformRoles: readonly string[]): StudioRole | null {
  if (platformRoles.includes("super_admin")) return "owner";
  if (platformRoles.includes("admin")) return "admin";
  return null;
}
