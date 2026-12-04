import { describe, expect, it } from 'vitest'
import { predictionPresentation } from './predictionPresentation'

describe('prediction presentation', () => {
  it('uses the requested positive-class wording exactly', () => {
    expect(predictionPresentation(1)).toEqual({
      title: 'Predicted: Serious Delinquency',
      description: 'The model estimates an elevated likelihood of serious delinquency (90+ days past due) within the next two years. This is a model prediction, not a confirmed future event.',
    })
  })

  it('uses the requested negative-class wording exactly', () => {
    expect(predictionPresentation(0)).toEqual({
      title: 'Predicted: No Serious Delinquency',
      description: 'The model estimates that the likelihood of serious delinquency is below its configured classification threshold. This does not guarantee that delinquency will not occur.',
    })
  })
})
