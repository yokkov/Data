import { Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatShortDate } from '../../lib/dates'
import { formatNumber } from '../../lib/format'
import type { ChartPoint } from '../metrics/stats'

const CHART_HEIGHT = 96
const LINE_COLOR = '#6366f1'
const TARGET_COLOR = '#f59e0b'

interface MetricChartProps {
  readonly points: readonly ChartPoint[]
  readonly target?: number
  readonly label: string
}

export function MetricChart({ points, target, label }: MetricChartProps) {
  return (
    <div role="img" aria-label={label} className="h-24 w-full">
      <ResponsiveContainer width="100%" height={CHART_HEIGHT} initialDimension={{ width: 300, height: CHART_HEIGHT }}>
        <LineChart data={[...points]} margin={{ top: 6, right: 4, bottom: 0, left: 4 }}>
          <XAxis dataKey="date" hide />
          <YAxis hide domain={['auto', 'auto']} />
          <Tooltip
            labelFormatter={(value) => formatShortDate(String(value))}
            formatter={(value) => [formatNumber(Number(value)), 'Value']}
          />
          {target !== undefined && (
            <ReferenceLine y={target} stroke={TARGET_COLOR} strokeDasharray="4 4" ifOverflow="extendDomain" />
          )}
          <Line
            type="monotone"
            dataKey="value"
            stroke={LINE_COLOR}
            strokeWidth={2}
            dot={false}
            connectNulls
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
