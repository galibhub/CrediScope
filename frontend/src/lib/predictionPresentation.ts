export type PredictionClass = 0 | 1

export function predictionPresentation(predictedClass: PredictionClass) {
  return predictedClass === 1
    ? {
        title: 'Predicted: Serious Delinquency',
        description: 'The model estimates an elevated likelihood of serious delinquency (90+ days past due) within the next two years. This is a model prediction, not a confirmed future event.',
      }
    : {
        title: 'Predicted: No Serious Delinquency',
        description: 'The model estimates that the likelihood of serious delinquency is below its configured classification threshold. This does not guarantee that delinquency will not occur.',
      }
}
