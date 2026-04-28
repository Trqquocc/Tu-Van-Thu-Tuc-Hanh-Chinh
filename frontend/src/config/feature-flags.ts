// Global feature flags. Flip to re-enable features.
// Phase 07 (org-management): teams ARE enabled — they map to "Phòng ban"
// inside each organization. Org-scoped uniqueness + auto-created default
// department (is_default=true) handled at the model + migration layer.
export const TEAMS_ENABLED = true;
