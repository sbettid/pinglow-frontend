<template>
  <div class="perf">
    <div v-if="props.data.datasets.length > 0" class="perf-toolbar">
      <div class="ranges" role="tablist" aria-label="Time range">
        <button
          v-for="r in RANGES"
          :key="r.label"
          class="range"
          :class="{ active: range === r.label }"
          role="tab"
          :aria-selected="range === r.label"
          @click="range = r.label"
        >{{ r.label }}</button>
      </div>
      <button class="btn ghost reset" :disabled="!zoomed" @click="resetZoom">
        <v-icon icon="mdi-magnify-minus-outline" size="16" /> Reset zoom
      </button>
    </div>
    <div v-if="visibleDatasets.length === 0" class="perf-empty">
      <v-icon icon="mdi-chart-line-variant" size="28" />
      <span v-if="props.data.datasets.length === 0">This check reports no performance data.</span>
      <span v-else>No data points in the selected range.</span>
    </div>
    <div v-else class="perf-canvas">
      <Line ref="lineChart" :data="{ datasets: visibleDatasets }" :options="chartOptions" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { Line, type ChartComponentRef } from 'vue-chartjs'
import {
  Chart as ChartJS, Tooltip, Legend, LineElement, PointElement, LinearScale, TimeScale, Filler,
  type ChartData, type ChartOptions, type Point,
} from 'chart.js'
import zoomPlugin from 'chartjs-plugin-zoom'
import 'chartjs-adapter-date-fns'
import { computed, ref, watch } from 'vue'
import { formatMetric, metricUnit } from '@/utils/units'
import '@/utils/sameTime'
import type { Threshold } from '@/types/PerformanceData'

ChartJS.register(Tooltip, Legend, LineElement, PointElement, LinearScale, TimeScale, Filler, zoomPlugin)

const props = defineProps<{ data: ChartData<'line', Point[], unknown> }>()

const RANGES = [
  { label: '1h', ms: 3600e3 },
  { label: '6h', ms: 6 * 3600e3 },
  { label: '24h', ms: 24 * 3600e3 },
  { label: '7d', ms: 7 * 24 * 3600e3 },
  { label: 'All', ms: Infinity },
]
const range = ref('24h')
const zoomed = ref(false)
// Legend clicks toggle lines into a focus set (fading the rest) instead of hiding them; empty set shows all.
const focused = ref<string[]>([])
const groupOf = (label: unknown) => String(label).replace(/_(warn|crit)$/, '')
const faded = (label: unknown) => focused.value.length > 0 && !focused.value.includes(String(label))
const fade = (color: string) => /^#[0-9a-f]{6}$/i.test(color) ? `${color}33` : color
const lineChart = ref<ChartComponentRef<'line'> | null>(null)

const visibleDatasets = computed(() => {
  const ms = RANGES.find(r => r.label === range.value)?.ms ?? Infinity
  const since = Date.now() - ms
  const sets = props.data.datasets
    .map(d => {
      const threshold = (d as { threshold?: Threshold }).threshold
      return {
        ...d,
        data: [...d.data].filter(p => (p.x as number) >= since).sort((a, b) => (a.x as number) - (b.x as number)),
        borderWidth: threshold ? 1 : 1.5,
        pointRadius: 0,
        pointHoverRadius: threshold ? 0 : 3,
        ...(threshold && { borderColor: css(threshold === 'warn' ? '--warning' : '--critical'), borderDash: [5, 4] }),
      }
    })
    .filter(d => d.data.length > 0)
  // Thresholds may have been reported later than their metric and rarely change: draw each across its metric's span.
  return sets.map(d => {
    const dim = faded(d.label) ? { borderColor: fade(String(d.borderColor)) } : {}
    if (!(d as { threshold?: Threshold }).threshold) return { ...d, ...dim }
    const base = sets.find(b => b.label === groupOf(d.label))
    const xs = (base ?? d).data.map(p => p.x as number)
    const y = d.data.at(-1)!.y
    return { ...d, ...dim, data: [{ x: Math.min(...xs), y }, { x: Math.max(...xs), y }] }
  })
})

watch(range, () => { zoomed.value = false })
watch(() => props.data, () => { focused.value = [] })

function css(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

const chartOptions = computed<ChartOptions<'line'>>(() => {
  const grid = css('--border')
  const text = css('--text-3')
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    interaction: { mode: 'sameTime', intersect: false },
    scales: {
      x: {
        type: 'time',
        grid: { color: grid, drawTicks: false },
        border: { display: false },
        ticks: { color: text, maxRotation: 0, autoSkipPadding: 24, padding: 6, font: { size: 11 } },
        time: { tooltipFormat: 'PP HH:mm:ss', displayFormats: { minute: 'HH:mm', hour: 'HH:mm', day: 'MMM d' } },
      },
      y: {
        // 10% padding, but never below zero for data that can't be negative (cpu %, loss…).
        afterDataLimits: (scale: { min: number; max: number; chart: ChartJS }) => {
          // Focused lines get the axis to themselves (within the visible time window).
          const x = scale.chart.scales.x
          const ys = scale.chart.data.datasets.filter(d => focused.value.includes(String(d.label)))
            .flatMap(d => d.data as Point[]).filter(p => !x || (p.x! >= x.min && p.x! <= x.max)).flatMap(p => p.y === null ? [] : [p.y])
          if (ys.length) [scale.min, scale.max] = [Math.min(...ys), Math.max(...ys)]
          const pad = (scale.max - scale.min) * 0.1 || 1
          const nonNegative = scale.min >= 0
          scale.max += pad
          scale.min = nonNegative ? Math.max(0, scale.min - pad) : scale.min - pad
        },
        grid: { color: grid, drawTicks: false },
        border: { display: false },
        ticks: {
          color: text, padding: 8, font: { size: 11 }, maxTicksLimit: 6,
          callback: (v: string | number) => {
            const units = new Set(props.data.datasets.map(d => metricUnit(String(d.label))))
            return units.size === 1 ? formatMetric(Number(v), String(props.data.datasets[0]?.label)) : v
          },
        },
      },
    },
    plugins: {
      legend: {
        position: 'bottom',
        align: 'start',
        labels: {
          color: css('--text-2'), boxWidth: 10, boxHeight: 2, padding: 14, font: { size: 12 },
          generateLabels: (chart: ChartJS) => ChartJS.defaults.plugins.legend.labels.generateLabels(chart)
            .map(item => faded(item.text) ? { ...item, fontColor: css('--text-3') } : item),
        },
        onHover: (e: { native: Event | null }) => { (e.native?.target as HTMLElement | null)?.style.setProperty('cursor', 'pointer') },
        onLeave: (e: { native: Event | null }) => { (e.native?.target as HTMLElement | null)?.style.removeProperty('cursor') },
        onClick: (_e: unknown, item: { text: string }) => {
          focused.value = focused.value.includes(item.text)
            ? focused.value.filter(l => l !== item.text)
            : [...focused.value, item.text]
        },
      },
      tooltip: {
        backgroundColor: css('--surface'),
        borderColor: css('--border-strong'),
        borderWidth: 1,
        titleColor: css('--text'),
        bodyColor: css('--text-2'),
        padding: 10,
        boxWidth: 8,
        boxHeight: 8,
        filter: (item: { dataset: { label?: string } }) => !faded(item.dataset.label),
        callbacks: {
          label: (ctx: { dataset: { label?: string }; parsed: { y: number | null } }) =>
            ` ${ctx.dataset.label}: ${formatMetric(ctx.parsed.y, ctx.dataset.label)}`,
        },
      },
      zoom: {
        limits: { x: { min: 'original', max: 'original', minRange: 60e3 } },
        zoom: { wheel: { enabled: true }, pinch: { enabled: true }, mode: 'x', onZoomComplete: () => { zoomed.value = true } },
        pan: { enabled: true, mode: 'x', onPanComplete: () => { zoomed.value = true } },
      },
    },
  }
})

function resetZoom() {
  // @ts-ignore resetZoom comes from chartjs-plugin-zoom
  lineChart.value?.chart?.resetZoom()
  zoomed.value = false
}
</script>

<style scoped>
.perf { display: flex; flex-direction: column; gap: 10px; height: 100%; min-height: 0; }
.perf-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.ranges { display: inline-flex; border: 1px solid var(--border-strong); border-radius: var(--radius); overflow: hidden; }
.range {
  height: 26px; padding: 0 10px; border: 0; border-right: 1px solid var(--border);
  background: var(--surface); color: var(--text-2); font: inherit; font-size: 12px; font-weight: 500; cursor: pointer;
}
.range:last-child { border-right: 0; }
.range:hover { color: var(--text); background: var(--row-hover); }
.range.active { background: var(--row-selected); color: var(--accent); }
.reset { height: 26px; font-size: 12px; }
.perf-canvas { position: relative; flex: 1 1 auto; min-height: 240px; }
.perf-empty {
  flex: 1 1 auto; min-height: 200px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px;
  color: var(--text-3); border: 1px dashed var(--border-strong); border-radius: var(--radius); font-size: 13px;
}
</style>
