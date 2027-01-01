import { cleanSourceHref } from "./sourceNotes";
import type { CountyMasterPlans } from "./types";

export function communityMasterPlanLink(plans: CountyMasterPlans | undefined, sectionId: string, town: string) {
  const plan = plans && Object.hasOwn(plans, sectionId) ? plans[sectionId] : undefined;
  if (!plan) return;
  const href = cleanSourceHref(plan.url);
  return href ? {
    href,
    label: plan.label,
    accessibleLabel: `${plan.label} for ${town}`,
    pageHref: cleanSourceHref(plan.pageUrl),
    town,
  } : undefined;
}
