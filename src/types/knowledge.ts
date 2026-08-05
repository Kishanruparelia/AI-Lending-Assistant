export type KnowledgeCategory =
  | 'loan-policy'
  | 'kyc'
  | 'foreclosure'
  | 'charges'
  | 'emi-rules'
  | 'collections'
  | 'faq'

export interface KnowledgeSection {
  heading: string
  body: string
}

export interface KnowledgeDoc {
  id: string
  title: string
  version: string
  category: KnowledgeCategory
  updatedAt: string
  sections: KnowledgeSection[]
}

export interface KnowledgeChunk {
  chunkId: string
  docId: string
  docTitle: string
  docVersion: string
  category: KnowledgeCategory
  heading: string
  text: string
}

export interface RetrievedChunk extends KnowledgeChunk {
  score: number
}
