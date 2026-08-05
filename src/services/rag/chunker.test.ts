import { describe, expect, it } from 'vitest'
import type { KnowledgeDoc } from '@/types/knowledge'
import { chunkDocument, chunkKnowledgeBase } from './chunker'
import { KNOWLEDGE_BASE } from '@/data/knowledgeBase'

const sampleDoc: KnowledgeDoc = {
  id: 'doc-test',
  title: 'Test Policy',
  version: 'v1.0',
  category: 'faq',
  updatedAt: '2026-01-01',
  sections: [
    { heading: 'Section One', body: 'Body of section one.' },
    { heading: 'Section Two', body: 'Body of section two.' },
  ],
}

describe('chunkDocument', () => {
  it('produces one chunk per section', () => {
    expect(chunkDocument(sampleDoc)).toHaveLength(2)
  })

  it('gives each chunk a unique, stable, doc-scoped id', () => {
    const chunks = chunkDocument(sampleDoc)
    expect(chunks[0].chunkId).toBe('doc-test::0')
    expect(chunks[1].chunkId).toBe('doc-test::1')
  })

  it('carries the doc title and version onto every chunk, for citation', () => {
    const chunks = chunkDocument(sampleDoc)
    expect(chunks.every((c) => c.docTitle === 'Test Policy' && c.docVersion === 'v1.0')).toBe(true)
  })

  it('prefixes the chunk text with its heading', () => {
    const [chunk] = chunkDocument(sampleDoc)
    expect(chunk.text).toBe('Section One. Body of section one.')
  })
})

describe('chunkKnowledgeBase', () => {
  it('flattens every section of every document into one list', () => {
    const totalSections = sampleDoc.sections.length
    expect(chunkKnowledgeBase([sampleDoc, sampleDoc])).toHaveLength(totalSections * 2)
  })

  it('produces no duplicate chunk ids across the real knowledge base', () => {
    const chunks = chunkKnowledgeBase(KNOWLEDGE_BASE)
    const ids = chunks.map((c) => c.chunkId)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('covers all 7 real policy documents', () => {
    const chunks = chunkKnowledgeBase(KNOWLEDGE_BASE)
    const docIds = new Set(chunks.map((c) => c.docId))
    expect(docIds.size).toBe(7)
  })
})
