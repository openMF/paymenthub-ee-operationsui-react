import { describe, it, expect } from 'vitest'
import { failureReason } from './failureReason'

// PHEE-512: the importer records why a batch failed; the Ops UI didn't show it.
describe('failureReason', () => {
  it('gives the reason the flow recorded', () => {
    expect(failureReason('Failed Batch Request: Event_BatchFailed (BATCH_ACCOUNT_LOOKUP_FAILED: account-mapper down)'))
      .toBe('BATCH_ACCOUNT_LOOKUP_FAILED: account-mapper down')
  })

  it('gives the end event when there is no reason, and a cut-off reason as it is', () => {
    expect(failureReason('Failed Batch Request: Event_BatchFailed')).toBe('Event_BatchFailed')
    expect(failureReason('Failed Batch Request: Event_BatchFailed (BATCH_ACCOUNT_LOOKUP_FAILED: a long…'))
      .toBe('BATCH_ACCOUNT_LOOKUP_FAILED: a long…')
  })

  it('is nothing for another note, or none', () => {
    expect(failureReason('some other note')).toBeNull()
    expect(failureReason(null)).toBeNull()
  })
})
