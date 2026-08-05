import type { KnowledgeChunk, KnowledgeDoc } from '@/types/knowledge'

/**
 * Splits each knowledge doc into one chunk per section. Section-level chunking (rather
 * than fixed-size token windows) keeps every chunk a coherent, independently-citable unit —
 * exactly what gets shown to the user as "Source: <title> — <heading>".
 */
export function chunkDocument(doc: KnowledgeDoc): KnowledgeChunk[] {
  return doc.sections.map((section, index) => ({
    chunkId: `${doc.id}::${index}`,
    docId: doc.id,
    docTitle: doc.title,
    docVersion: doc.version,
    category: doc.category,
    heading: section.heading,
    text: `${section.heading}. ${section.body}`,
  }))
}

export function chunkKnowledgeBase(docs: KnowledgeDoc[]): KnowledgeChunk[] {
  return docs.flatMap(chunkDocument)
}
