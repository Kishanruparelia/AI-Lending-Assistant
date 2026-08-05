/**
 * Mirrors the eligibility rule written in prose in the Loan Closure Policy KB doc
 * ("the lower of 12 EMIs or 50% of original tenure"). Numeric eligibility rules like this
 * are computed in code rather than left for an LLM to infer from the policy paragraph at
 * answer time — see docs/ORCHESTRATOR.md for why. If the policy doc's wording changes, this
 * function needs to change with it; that coupling is intentional and called out there too.
 */
export function isForeclosureEligible(emisPaid: number, tenureMonths: number): boolean {
  return emisPaid >= foreclosureEmisRequired(tenureMonths)
}

export function foreclosureEmisRequired(tenureMonths: number): number {
  return Math.min(12, Math.ceil(tenureMonths / 2))
}
