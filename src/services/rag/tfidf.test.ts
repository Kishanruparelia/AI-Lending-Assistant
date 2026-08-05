import { describe, expect, it } from 'vitest'
import { buildTfidfIndex, cosineSimilarity, tokenize, vectorize } from './tfidf'

describe('tokenize', () => {
  it('lowercases and strips punctuation', () => {
    // Note: "what" isn't in the stopword list (only "is"/"my" are) — a deliberate
    // implementation detail, not a bug; it doesn't meaningfully hurt matching in practice.
    expect(tokenize('What is my EMI?')).toEqual(['what', 'emi'])
  })

  it('removes stopwords', () => {
    expect(tokenize('is the status of my loan')).toEqual(['status', 'loan'])
  })

  it('stems simple plurals ("emis" -> "emi", "charges" -> "charge")', () => {
    expect(tokenize('emis and charges')).toEqual(['emi', 'charge'])
  })

  it('does not mangle domain words that naive plural-stripping would break', () => {
    // "status" -> "statu" would be a real bug: "loan status" is a core phrase in this app.
    expect(tokenize('loan status')).toEqual(['loan', 'status'])
  })

  it('preserves Devanagari script instead of stripping it to nothing', () => {
    const tokens = tokenize('मेरी ईएमआई कितनी है')
    expect(tokens.length).toBeGreaterThan(0)
    expect(tokens.some((t) => /[ऀ-ॿ]/.test(t))).toBe(true)
  })

  it('drops single-character tokens', () => {
    expect(tokenize('a b emi')).toEqual(['emi'])
  })
})

describe('cosineSimilarity', () => {
  it('is 1 for identical vectors', () => {
    const v = vectorize(['foreclosure', 'charge'], buildTfidfIndex([['foreclosure', 'charge'], ['kyc', 'document']]))
    expect(cosineSimilarity(v, v)).toBeCloseTo(1, 5)
  })

  it('is 0 for vectors with no shared terms', () => {
    const index = buildTfidfIndex([['foreclosure', 'charge'], ['kyc', 'document']])
    const a = vectorize(['foreclosure'], index)
    const b = vectorize(['kyc'], index)
    expect(cosineSimilarity(a, b)).toBe(0)
  })

  it('is symmetric', () => {
    const index = buildTfidfIndex([['foreclosure', 'charge', 'loan'], ['kyc', 'document', 'loan']])
    const a = vectorize(['foreclosure', 'loan'], index)
    const b = vectorize(['loan', 'document'], index)
    expect(cosineSimilarity(a, b)).toBeCloseTo(cosineSimilarity(b, a), 10)
  })

  it('is 0 when either vector is empty', () => {
    const index = buildTfidfIndex([['foreclosure']])
    const a = vectorize(['foreclosure'], index)
    const empty = vectorize([], index)
    expect(cosineSimilarity(a, empty)).toBe(0)
  })
})

describe('buildTfidfIndex / vectorize', () => {
  it('gives a word that appears in every document a lower idf than a rare word', () => {
    const docs = [
      ['loan', 'foreclosure', 'charge'],
      ['loan', 'kyc', 'document'],
      ['loan', 'emi', 'payment'],
    ]
    const index = buildTfidfIndex(docs)
    expect(index.idf.get('loan')!).toBeLessThan(index.idf.get('foreclosure')!)
  })

  it('ranks a chunk containing the query term above one that does not', () => {
    const docs = [
      tokenize('Foreclosure charges are two percent of the outstanding principal'),
      tokenize('KYC documents include proof of identity and proof of address'),
    ]
    const index = buildTfidfIndex(docs)
    const query = vectorize(tokenize('What are the foreclosure charges'), index)
    const foreclosureDoc = vectorize(docs[0], index)
    const kycDoc = vectorize(docs[1], index)
    expect(cosineSimilarity(query, foreclosureDoc)).toBeGreaterThan(cosineSimilarity(query, kycDoc))
  })
})
