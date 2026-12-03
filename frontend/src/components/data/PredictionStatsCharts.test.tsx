import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DailyTrendChart, OutcomeChart, ProbabilityChart, SourceChart } from './PredictionStatsCharts'
import type { PredictionStatsResponse } from '../../lib/api'

const stats: PredictionStatsResponse = {
  date_range: '7d',
  generated_at: '2026-12-03T12:00:00Z',
  total_predictions: 3,
  serious_delinquency_predicted: 1,
  not_predicted: 2,
  positive_prediction_rate: 1 / 3,
  daily_prediction_counts: [{
    date: '2026-12-03', total_predictions: 3,
    serious_delinquency_predicted: 1, not_predicted: 2,
  }],
  prediction_source_counts: { single: 1, batch: 2 },
  probability_distribution: Array.from({ length: 10 }, (_, index) => ({
    lower_bound: index / 10,
    upper_bound: (index + 1) / 10,
    count: index === 0 ? 1 : index === 1 ? 2 : 0,
  })),
}

describe('prediction analytics chart alternatives', () => {
  it('exposes the plotted values as screen-reader text', () => {
    const { rerender } = render(<OutcomeChart stats={stats} />)
    expect(screen.getByText('Not predicted (0): 2 saved predictions')).toBeInTheDocument()
    expect(screen.getByText('Serious delinquency (1): 1 saved predictions')).toBeInTheDocument()

    rerender(<DailyTrendChart stats={stats} />)
    expect(screen.getByText('2026-12-03: 3 saved predictions, 1 class 1, 2 class 0')).toBeInTheDocument()

    rerender(<SourceChart stats={stats} />)
    expect(screen.getByText('Single assessments: 1 saved predictions')).toBeInTheDocument()
    expect(screen.getByText('Batch assessments: 2 saved predictions')).toBeInTheDocument()

    rerender(<ProbabilityChart stats={stats} />)
    expect(screen.getByText('0–10%: 1 saved predictions')).toBeInTheDocument()
    expect(screen.getByText('10–20%: 2 saved predictions')).toBeInTheDocument()
  })
})
