import type { ApiResult } from './mockApiClient'
import { getCustomerProfile, getCreditLimit } from './customerApi'
import { getLoanDetails, getLoanStatus, getOutstandingBalance } from './loanApi'
import { getEMI, getNextPayment, getRemainingEMIs } from './emiApi'

/**
 * The tool-calling catalog. Shaped the way you'd hand tools to an LLM's function-calling
 * API (name + description + a runner) so the orchestrator's "which tool(s) do I need"
 * step reads the same whether the decision is made by rules (as here) or by a model.
 */
export interface ToolDefinition {
  name: string
  label: string
  description: string
  run: (customerId: string) => Promise<ApiResult<unknown>>
}

export const TOOL_REGISTRY = {
  getCustomerProfile: {
    name: 'getCustomerProfile',
    label: 'Customer Profile API',
    description: "Fetches the customer's name, contact details, city, segment, and KYC status.",
    run: getCustomerProfile,
  },
  getLoanDetails: {
    name: 'getLoanDetails',
    label: 'Loan Details API',
    description: 'Fetches full loan details: principal, tenure, rate, EMI, dates, and balances.',
    run: getLoanDetails,
  },
  getLoanStatus: {
    name: 'getLoanStatus',
    label: 'Loan Status API',
    description: 'Fetches the current loan/application status and rejection reason if applicable.',
    run: getLoanStatus,
  },
  getOutstandingBalance: {
    name: 'getOutstandingBalance',
    label: 'Outstanding Balance API',
    description: 'Fetches outstanding principal, total payable, and accrued late fees.',
    run: getOutstandingBalance,
  },
  getEMI: {
    name: 'getEMI',
    label: 'EMI Details API',
    description: 'Fetches the EMI amount, tenure, rate, and count of EMIs paid/remaining.',
    run: getEMI,
  },
  getNextPayment: {
    name: 'getNextPayment',
    label: 'Next Payment API',
    description: 'Fetches the next due date and amount, and whether the account is overdue.',
    run: getNextPayment,
  },
  getRemainingEMIs: {
    name: 'getRemainingEMIs',
    label: 'Remaining EMIs API',
    description: 'Fetches how many EMIs have been paid vs. remain on the loan.',
    run: getRemainingEMIs,
  },
  getCreditLimit: {
    name: 'getCreditLimit',
    label: 'Credit Limit API',
    description: 'Fetches the credit line limit, amount used, and next minimum-due date.',
    run: getCreditLimit,
  },
} as const satisfies Record<string, ToolDefinition>

export type ToolName = keyof typeof TOOL_REGISTRY
