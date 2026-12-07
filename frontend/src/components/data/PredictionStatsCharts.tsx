import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { PredictionStatsResponse } from '../../lib/api'

const GREEN = '#20a77a'
const NAVY = '#183b38'
const MUTED = '#596b63'
const number = new Intl.NumberFormat()

function ChartEmpty({ text }: { text: string }) {
  return <div className="stats-chart-empty" role="status">{text}</div>
}

function ChartDataSummary({ items }: { items: string[] }) {
  return <ul className="sr-only">{items.map((item) => <li key={item}>{item}</li>)}</ul>
}

export function OutcomeChart({ stats }: { stats: PredictionStatsResponse }) {
  const data = [
    { name: 'Not predicted (0)', count: stats.not_predicted, fill: NAVY },
    { name: 'Serious delinquency (1)', count: stats.serious_delinquency_predicted, fill: GREEN },
  ]
  return <>
    <div className="stats-chart" role="img" aria-label="Saved predictions by predicted class">
    {stats.total_predictions === 0 ? <ChartEmpty text="No saved predictions in this period." /> : <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -14 }}>
        <CartesianGrid stroke="#e8eeeb" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(value) => [number.format(Number(value)), 'Saved predictions']} />
        <Bar dataKey="count" radius={[5, 5, 0, 0]}>{data.map((entry) => <Cell key={entry.name} fill={entry.fill} />)}</Bar>
      </BarChart>
    </ResponsiveContainer>}
    </div>
    <ChartDataSummary items={data.map((item) => `${item.name}: ${number.format(item.count)} saved predictions`)} />
  </>
}

export function DailyTrendChart({ stats }: { stats: PredictionStatsResponse }) {
  const data = stats.daily_prediction_counts.map((item) => ({ ...item, date: item.date.slice(5) }))
  return <>
    <div className="stats-chart" role="img" aria-label="Daily saved prediction trend">
    {data.length === 0 ? <ChartEmpty text="Daily activity will appear when a prediction is saved." /> : <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 10, right: 14, bottom: 0, left: -14 }}>
        <CartesianGrid stroke="#e8eeeb" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="date" tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} minTickGap={16} />
        <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(value) => [number.format(Number(value)), 'Saved predictions']} />
        <Line type="monotone" dataKey="total_predictions" name="Saved predictions" stroke={GREEN} strokeWidth={2.5} dot={{ r: 3, fill: GREEN }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>}
    </div>
    <ChartDataSummary items={stats.daily_prediction_counts.map((item) => `${item.date}: ${number.format(item.total_predictions)} saved predictions, ${number.format(item.serious_delinquency_predicted)} class 1, ${number.format(item.not_predicted)} class 0`)} />
  </>
}

export function SourceChart({ stats }: { stats: PredictionStatsResponse }) {
  const data = [
    { name: 'Single', value: stats.prediction_source_counts.single, color: GREEN },
    { name: 'Batch', value: stats.prediction_source_counts.batch, color: NAVY },
  ].filter((item) => item.value > 0)
  return <>
    <div className="stats-source-wrap">
    {data.length === 0 ? <ChartEmpty text="No saved single or batch predictions yet." /> : <>
      <div className="stats-source-chart" role="img" aria-label="Single and batch saved prediction breakdown"><ResponsiveContainer width="100%" height="100%">
        <PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="84%" paddingAngle={3} stroke="none">{data.map((entry) => <Cell key={entry.name} fill={entry.color} />)}</Pie><Tooltip formatter={(value) => [number.format(Number(value)), 'Saved predictions']} /></PieChart>
      </ResponsiveContainer></div>
      <div className="stats-source-legend">{data.map((item) => <div key={item.name}><span style={{ backgroundColor: item.color }} />{item.name}<strong>{number.format(item.value)}</strong></div>)}</div>
    </>}
    </div>
    <ChartDataSummary items={[
      `Single assessments: ${number.format(stats.prediction_source_counts.single)} saved predictions`,
      `Batch assessments: ${number.format(stats.prediction_source_counts.batch)} saved predictions`,
    ]} />
  </>
}

export function ProbabilityChart({ stats }: { stats: PredictionStatsResponse }) {
  const data = stats.probability_distribution.map((item) => ({
    range: `${Math.round(item.lower_bound * 100)}–${Math.round(item.upper_bound * 100)}%`, count: item.count,
  }))
  return <>
    <div className="stats-chart" role="img" aria-label="Estimated probability distribution for saved predictions">
    {stats.total_predictions === 0 ? <ChartEmpty text="Probability distribution requires saved predictions." /> : <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: -14 }}>
        <CartesianGrid stroke="#e8eeeb" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey="range" tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} interval={1} />
        <YAxis allowDecimals={false} tick={{ fill: MUTED, fontSize: 13 }} axisLine={false} tickLine={false} />
        <Tooltip formatter={(value) => [number.format(Number(value)), 'Saved predictions']} />
        <Bar dataKey="count" name="Saved predictions" fill={GREEN} radius={[4, 4, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>}
    </div>
    <ChartDataSummary items={data.map((item) => `${item.range}: ${number.format(item.count)} saved predictions`)} />
  </>
}
