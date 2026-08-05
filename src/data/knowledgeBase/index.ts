import type { KnowledgeDoc } from '@/types/knowledge'
import { loanPoliciesDoc } from './loanPolicies'
import { kycDoc } from './kyc'
import { foreclosureDoc } from './foreclosure'
import { chargesDoc } from './charges'
import { emiRulesDoc } from './emiRules'
import { collectionsDoc } from './collections'
import { faqsDoc } from './faqs'

export const KNOWLEDGE_BASE: KnowledgeDoc[] = [
  loanPoliciesDoc,
  kycDoc,
  foreclosureDoc,
  chargesDoc,
  emiRulesDoc,
  collectionsDoc,
  faqsDoc,
]
