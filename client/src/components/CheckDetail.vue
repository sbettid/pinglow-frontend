<template>
  <v-navigation-drawer
    :model-value="open"
    location="right"
    temporary
    :width="mobile ? undefined : 680"
    class="detail-drawer"
    :class="{ 'detail-mobile': mobile }"
    @update:model-value="v => emit('update:open', v)"
  >
    <div v-if="check" class="detail">
      <header class="detail-head">
        <div class="detail-title-row">
          <span class="kind-icon" :title="kind.label"><v-icon :icon="kind.icon" size="18" /></span>
          <h2 class="detail-title" :title="check.check_name">{{ check.check_name }}</h2>
          <button class="btn ghost icon" aria-label="Close" @click="emit('update:open', false)">
            <v-icon icon="mdi-close" size="18" />
          </button>
        </div>
        <div class="detail-sub">
          <span class="status-pill" :class="`tone-${status.tone}`">{{ status.label }}</span>
          <span>{{ kind.label }}</span>
          <span class="dot" />
          <span>{{ check.group_name ?? 'Ungrouped' }}</span>
          <span class="dot" />
          <span>{{ target }}</span>
          <template v-if="check.notifications_muted">
            <span class="dot" />
            <span class="muted-tag"><v-icon icon="mdi-bell-off-outline" size="14" /> Muted</span>
          </template>
        </div>
        <div v-if="canOperate" class="detail-actions">
          <button class="btn" :disabled="busy" @click="runNow"><v-icon icon="mdi-play" size="16" /> Run now</button>
          <v-menu location="bottom start">
            <template #activator="{ props: menuProps }">
              <button class="btn" v-bind="menuProps" :disabled="busy">
                <v-icon :icon="check.notifications_muted ? 'mdi-bell-off-outline' : 'mdi-bell-outline'" size="16" />
                {{ check.notifications_muted ? 'Muted' : 'Mute' }}
                <v-icon icon="mdi-chevron-down" size="16" />
              </button>
            </template>
            <v-list density="compact" class="menu-list">
              <v-list-item v-for="m in MUTES" :key="m.label" :title="m.label" @click="mute(m.minutes)" />
              <v-divider v-if="check.notifications_muted" />
              <v-list-item v-if="check.notifications_muted" title="Unmute" @click="unmute" />
            </v-list>
          </v-menu>
          <button class="btn" :disabled="busy" @click="resultDialog = true"><v-icon icon="mdi-upload-outline" size="16" /> Submit result</button>
        </div>
      </header>

      <nav v-if="!merged" class="tabs" role="tablist">
        <button class="tab" :class="{ active: tab === 'overview' }" role="tab" @click="tab = 'overview'">Overview</button>
        <button class="tab" :class="{ active: tab === 'history' }" role="tab" @click="tab = 'history'">
          History <span v-if="history" class="tab-count">{{ history.total }}</span>
        </button>
      </nav>

      <div class="panels">
      <section v-if="merged || tab === 'overview'" class="panel">
        <dl class="facts">
          <div><dt>Last run</dt><dd :title="check.timestamp ? formatDateTime(check.timestamp) : ''">
            {{ check.timestamp ? formatDateTime(check.timestamp) : 'Never' }}
            <span v-if="check.timestamp" class="faint"> · {{ formatRelative(check.timestamp, now) }}</span>
          </dd></div>
          <div><dt>Next run</dt><dd>
            <template v-if="nextRun(check)">{{ formatDateTime(new Date(nextRun(check)!).toISOString()) }}<span class="faint"> · {{ formatUntil(nextRun(check)!, now) }}</span></template>
            <template v-else>{{ check.passive ? 'Passive: results are pushed' : '—' }}</template>
          </dd></div>
          <div><dt>Interval</dt><dd>{{ check.passive ? 'Passive' : `Every ${formatInterval(check.interval)}` }}</dd></div>
          <div><dt>Runs on</dt><dd>{{ target }}</dd></div>
          <div><dt>Notifications</dt><dd>
            <template v-if="check.notifications_muted">
              Muted{{ check.notifications_muted_until ? ` until ${formatDateTime(String(check.notifications_muted_until))}` : '' }}
            </template>
            <template v-else>Active</template>
          </dd></div>
          <div><dt>Kind</dt><dd><v-icon :icon="kind.icon" size="14" class="faint" /> {{ kind.label }}</dd></div>
        </dl>

        <h3 class="section-title">Status · {{ range }}</h3>
        <div class="status-box">
          <TrendCell :trend="trend" :tone="status.tone" :output="check.output" mode="status" tall @pick="t => emit('pick', t)" />
          <div v-if="distribution.length" class="dist" aria-hidden="true">
            <span v-for="d in distribution" :key="d.key" class="dist-seg" :class="`tone-${d.tone}`" :style="{ flexGrow: d.count }" />
          </div>
          <div class="dist-legend">
            <span v-for="d in distribution" :key="d.key" class="dist-item" :class="`tone-${d.tone}`">
              <span class="dot" />{{ d.label }} <b>{{ d.share }}</b> <span class="faint">({{ d.count }})</span>
            </span>
            <span v-if="!distribution.length" class="faint">No results in the last {{ range }}.</span>
            <span class="spacer" />
            <span class="faint" :title="problems.length ? `${problems.length} problems recovered in the stored history` : ''">
              <template v-if="mttr !== null">Mean time to recover <b class="plain">{{ formatDuration(mttr) }}</b> · {{ problems.length }} {{ problems.length === 1 ? 'incident' : 'incidents' }}</template>
              <template v-else>No recovered incidents</template>
            </span>
          </div>
        </div>

        <template v-if="!merged">
          <h3 class="section-title">Latest output</h3>
          <OutputBlock :text="check.output" boxed :lines="8" />
        </template>

        <template v-if="perfLoading || hasPerf">
          <h3 class="section-title">Performance</h3>
          <div class="chart-box">
            <div v-if="perfLoading" class="loading"><v-progress-linear indeterminate color="primary" /></div>
            <PerformanceDataChart v-else :data="chartData" />
          </div>
        </template>
      </section>

      <section v-if="merged || tab === 'history'" class="panel" :class="{ 'merged-history': merged }">
        <div class="history-bar">
          <h3 v-if="merged" class="section-title inline">History <span v-if="history" class="tab-count">{{ history.total }}</span></h3>
          <label class="toggle">
            <input v-model="stateChanges" type="checkbox" @change="page = 1; focusIndex = null" />
            Only state changes
          </label>
          <button class="btn ghost icon" aria-label="Refresh history" :disabled="historyLoading" @click="loadHistory">
            <v-icon icon="mdi-refresh" size="16" />
          </button>
        </div>
        <v-progress-linear v-if="historyLoading" indeterminate color="primary" />
        <div v-else-if="historyError" class="empty error">{{ historyError }} <button class="btn ghost" @click="loadHistory">Retry</button></div>
        <div v-else-if="!history || history.total === 0" class="empty">No results recorded yet.</div>
        <table v-else class="history">
          <thead><tr><th class="c-time">Time</th><th class="c-status">Status</th><th>Output</th></tr></thead>
          <tbody>
            <tr v-for="(e, i) in history.history" :key="e.timestamp" :class="{ focused: !stateChanges && (page - 1) * PAGE + i === focusIndex }">
              <td class="c-time" :title="formatRelative(e.timestamp, now)">{{ formatDateTime(e.timestamp) }}</td>
              <td class="c-status"><span class="status-pill" :class="`tone-${statusMeta(e.status).tone}`">{{ statusMeta(e.status).label }}</span></td>
              <td class="out"><OutputBlock :text="e.output" /></td>
            </tr>
          </tbody>
        </table>
        <div v-if="history && history.total > PAGE" class="pager">
          <button class="btn ghost icon" :disabled="page === 1" aria-label="Previous page" @click="page--"><v-icon icon="mdi-chevron-left" size="18" /></button>
          <span class="faint">Page {{ page }} of {{ Math.ceil(history.total / PAGE) }}</span>
          <button class="btn ghost icon" :disabled="page >= Math.ceil(history.total / PAGE)" aria-label="Next page" @click="page++"><v-icon icon="mdi-chevron-right" size="18" /></button>
        </div>
      </section>
      </div>
    </div>
  </v-navigation-drawer>

  <v-dialog v-model="resultDialog" max-width="480">
    <div class="dialog">
      <h3>Submit result</h3>
      <p class="faint">Record a result for <span class="mono">{{ check?.check_name }}</span> as if the check had run.</p>
      <label class="field">Status
        <select v-model.number="resultStatus">
          <option :value="0">OK</option>
          <option :value="1">Warning</option>
          <option :value="2">Critical</option>
        </select>
      </label>
      <label class="field">Output
        <textarea v-model="resultOutput" rows="4" class="mono" />
      </label>
      <div class="dialog-actions">
        <button class="btn" :disabled="busy" @click="resultDialog = false">Cancel</button>
        <button class="btn primary" :disabled="busy" @click="submitResult">Submit</button>
      </div>
    </div>
  </v-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useDisplay } from 'vuetify'
import type { ChartData, Point } from 'chart.js'
import type { CheckHistoryPage, CheckWithStatus } from '@/types/Check'
import { mapPerformanceData } from '@/types/PerformanceData'
import { formatDateTime, formatDuration, formatInterval, formatRelative, formatUntil, nextRun } from '@/utils/Datetime'
import { statusMeta } from '@/utils/status'
import { checkKind } from '@/utils/kind'
import {
  getCheckHistory, getCheckPerformanceData, muteNotificaton, processCheckResult, scheduleCheckNow, unmuteNotificaton,
} from '@/api/pinglow'
import PerformanceDataChart from './PerformanceDataChart.vue'
import TrendCell from './TrendCell.vue'
import OutputBlock from './OutputBlock.vue'
import type { Trend } from '@/utils/trend'
import { meanTimeToRecover, type StateEvent } from '@/utils/events'
import { STATUS_ORDER } from '@/utils/status'

const props = defineProps<{
  open: boolean
  check: CheckWithStatus | null
  canOperate: boolean
  now: number
  focus?: { name: string; index: number; nonce: number } | null
  trend?: Trend
  events?: StateEvent[]
  range: string
}>()
const emit = defineEmits<{ 'update:open': [boolean]; refresh: [string]; pick: [number] }>()

const distribution = computed(() => {
  const counts = props.trend?.counts ?? {}
  const total = Object.values(counts).reduce((a, b) => a + b, 0)
  return [...STATUS_ORDER].reverse().flatMap(key => {
    const count = Object.entries(counts).filter(([s]) => statusMeta(s).key === key).reduce((a, [, c]) => a + c, 0)
    if (!count) return []
    const share = count / total
    return [{ ...statusMeta(key), count, share: share === 1 ? '100%' : `${(share * 100).toFixed(1)}%` }]
  })
})
const problems = computed(() => (props.events ?? []).filter(e => e.to !== 'Ok' && e.until !== null))
const mttr = computed(() => meanTimeToRecover(props.events ?? []))
const { mobile } = useDisplay()

const MUTES = [
  { label: 'For 1 hour', minutes: 60 },
  { label: 'For 8 hours', minutes: 480 },
  { label: 'For 1 day', minutes: 1440 },
  { label: 'For 1 week', minutes: 10080 },
  { label: 'Until unmuted', minutes: null },
]
const PAGE = 15

const tab = ref<'overview' | 'history'>('overview')
const busy = ref(false)
const status = computed(() => statusMeta(props.check?.status))
const kind = computed(() => checkKind(props.check ?? {}))
const target = computed(() => {
  const runOn = props.check?.run_on ?? 'cluster'
  return runOn.startsWith('agent/') ? `Agent ${runOn.slice(6)}` : runOn === 'cluster' ? 'Cluster' : runOn
})

const chartData = ref<ChartData<'line', Point[], unknown>>({ datasets: [] })
const perfLoading = ref(false)

const history = ref<CheckHistoryPage | null>(null)
const historyLoading = ref(false)
const historyError = ref('')
const page = ref(1)
const stateChanges = ref(true)
let historyReq = 0

const hasPerf = computed(() => (chartData.value?.datasets?.length ?? 0) > 0)
// Without performance data there is no chart: details and history on one page.
const merged = computed(() => !perfLoading.value && !hasPerf.value)

async function loadPerf() {
  if (!props.check) return
  perfLoading.value = true
  try {
    chartData.value = { datasets: mapPerformanceData(await getCheckPerformanceData(props.check)) }
  } catch {
    chartData.value = { datasets: [] }
  } finally {
    perfLoading.value = false
  }
}

async function loadHistory() {
  if (!props.check) return
  const id = ++historyReq
  historyLoading.value = true
  historyError.value = ''
  try {
    const result = await getCheckHistory(props.check, page.value, PAGE, stateChanges.value)
    if (id === historyReq) {
      history.value = result
      if (focusIndex.value !== null) void nextTick(() => document.querySelector('.history tr.focused')?.scrollIntoView({ block: 'center' }))
    }
  } catch {
    if (id === historyReq) historyError.value = 'Unable to load history.'
  } finally {
    if (id === historyReq) historyLoading.value = false
  }
}

const focusIndex = ref<number | null>(null)

function applyFocus() {
  const f = props.focus
  if (!f || f.name !== props.check?.check_name) return
  tab.value = 'history'
  stateChanges.value = false
  focusIndex.value = f.index
  page.value = Math.floor(f.index / PAGE) + 1
}

watch(() => [props.open, props.check?.check_name] as const, ([open, name], old) => {
  if (!open || !name) return
  if (old && old[1] === name && old[0]) return
  tab.value = 'overview'
  page.value = 1
  stateChanges.value = true
  history.value = null
  focusIndex.value = null
  applyFocus()
  void loadPerf()
  void loadHistory()
}, { immediate: true })

watch([page, stateChanges], () => { void loadHistory() })
watch(() => props.focus?.nonce, () => { if (props.open) applyFocus() })

async function act(fn: () => Promise<void>) {
  if (!props.check) return
  busy.value = true
  try {
    await fn()
    emit('refresh', props.check.check_name)
  } finally {
    busy.value = false
  }
}

const runNow = () => act(() => scheduleCheckNow(props.check!))
const mute = (minutes: number | null) => act(() => muteNotificaton(
  props.check!, minutes === null ? null : new Date(Date.now() + minutes * 60e3).toISOString()))
const unmute = () => act(() => unmuteNotificaton(props.check!))

const resultDialog = ref(false)
const resultStatus = ref(0)
const resultOutput = ref('')
async function submitResult() {
  await act(() => processCheckResult(props.check!, { status: resultStatus.value, output: resultOutput.value }))
  resultDialog.value = false
  resultOutput.value = ''
}
</script>

<style scoped>
.detail-drawer { background: var(--surface) !important; border-left: 1px solid var(--border) !important; box-shadow: none !important; }
.detail-drawer.v-navigation-drawer--active { box-shadow: -12px 0 32px rgba(16, 24, 40, 0.14) !important; }
.detail-mobile { width: 100% !important; }
.detail { display: flex; flex-direction: column; height: 100%; color: var(--text); }
.detail-head { padding: 18px 20px 14px; border-bottom: 1px solid var(--border); display: flex; flex-direction: column; gap: 10px; }
.detail-title-row { display: flex; align-items: center; gap: 10px; }
.kind-icon {
  flex: 0 0 auto; width: 32px; height: 32px; display: grid; place-items: center;
  border: 1px solid var(--border); border-radius: var(--radius); background: var(--surface-2); color: var(--text-2);
}
.detail-title { flex: 1 1 auto; margin: 0; font-size: 17px; font-weight: 600; letter-spacing: -0.01em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.detail-sub { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; color: var(--text-2); font-size: 13px; }
.dot { width: 3px; height: 3px; border-radius: 50%; background: var(--text-3); }
.muted-tag { display: inline-flex; align-items: center; gap: 4px; }
.detail-actions { display: flex; flex-wrap: wrap; gap: 8px; }

.tabs { display: flex; gap: 4px; padding: 0 20px; border-bottom: 1px solid var(--border); }
.tab {
  position: relative; height: 40px; padding: 0 10px; border: 0; background: none; color: var(--text-2);
  font: inherit; font-size: 13px; font-weight: 500; cursor: pointer;
}
.tab:hover { color: var(--text); }
.tab.active { color: var(--text); }
.tab.active::after { content: ""; position: absolute; left: 8px; right: 8px; bottom: -1px; height: 2px; background: var(--accent); border-radius: 2px; }
.tab-count { margin-left: 4px; padding: 0 6px; border-radius: 999px; background: var(--pending-bg); color: var(--text-2); font-size: 11px; }

.panels { flex: 1 1 auto; overflow-y: auto; }
.panel { padding: 18px 20px 24px; display: flex; flex-direction: column; gap: 12px; }
.facts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0; margin: 0; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; }
.facts > div { padding: 10px 14px; border-bottom: 1px solid var(--border); }
.facts > div:nth-child(odd) { border-right: 1px solid var(--border); }
.facts > div:nth-last-child(-n + 2) { border-bottom: 0; }
.facts dt { font-size: 11.5px; font-weight: 500; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.04em; margin-bottom: 2px; }
.facts dd { margin: 0; font-size: 13px; }
.faint { color: var(--text-3); }
.section-title { margin: 8px 0 0; font-size: 12px; font-weight: 600; color: var(--text-2); text-transform: uppercase; letter-spacing: 0.05em; }
.output {
  margin: 0; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius);
  background: var(--surface-2); white-space: pre-wrap; overflow-wrap: anywhere; color: var(--text);
}
.chart-box { height: 340px; display: flex; flex-direction: column; }
.loading { padding: 40px 0; }

.history-bar { display: flex; align-items: center; justify-content: space-between; }
.toggle { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; color: var(--text-2); cursor: pointer; }
.toggle input { accent-color: var(--accent); }
.history { width: 100%; border-collapse: collapse; font-size: 13px; }
.history th { text-align: left; font-size: 11.5px; font-weight: 500; color: var(--text-3); text-transform: uppercase; letter-spacing: 0.04em; padding: 6px 8px; border-bottom: 1px solid var(--border); }
.history td { padding: 8px; border-bottom: 1px solid var(--border); vertical-align: top; }
.c-time { white-space: nowrap; color: var(--text-2); width: 1%; }
.c-status { width: 1%; }
.out { color: var(--text); min-width: 0; }
.status-box { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border: 1px solid var(--border); border-radius: var(--radius); }
.dist { display: flex; gap: 2px; height: 6px; border-radius: 3px; overflow: hidden; }
.dist-seg { flex-basis: 0; min-width: 3px; background: var(--tone); }
.dist-seg.tone-ok { background: color-mix(in srgb, var(--ok) 70%, transparent); }
.dist-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; font-size: 12.5px; color: var(--text-2); }
.dist-item { display: inline-flex; align-items: center; gap: 5px; }
.dist-item b, .plain { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
.dist-item .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--tone); }
.spacer { flex: 1; }
.empty { padding: 48px 0; text-align: center; color: var(--text-3); }
.empty.error { color: var(--critical); }
.pager { display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 13px; }

.menu-list { background: var(--surface) !important; color: var(--text) !important; border: 1px solid var(--border); }

.dialog { background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 10px; padding: 20px; display: flex; flex-direction: column; gap: 12px; }
.dialog h3 { margin: 0; font-size: 16px; font-weight: 600; }
.dialog p { margin: 0; font-size: 13px; }
.field { display: flex; flex-direction: column; gap: 6px; font-size: 12px; font-weight: 500; color: var(--text-2); }
.field select, .field textarea {
  font: inherit; font-size: 13px; color: var(--text); background: var(--surface-2);
  border: 1px solid var(--border-strong); border-radius: var(--radius); padding: 7px 9px;
}
.dialog-actions { display: flex; justify-content: flex-end; gap: 8px; }
.merged-history { padding-top: 0 !important; }
.section-title.inline { margin: 0 auto 0 0; display: inline-flex; align-items: center; gap: 6px; }
.history tr.focused td { background: var(--row-selected); }
.history tr.focused td:first-child { box-shadow: inset 2px 0 0 var(--accent); }

@media (max-width: 600px) {
  .detail-title { white-space: normal; overflow-wrap: anywhere; }
  .history thead { display: none; }
  .history, .history tbody { display: block; }
  .history tr { display: grid; grid-template-columns: minmax(0, 1fr) auto; grid-template-areas: "time status" "out out"; gap: 6px 8px; padding: 10px 4px; border-bottom: 1px solid var(--border); }
  .history td { display: block; padding: 0; border: 0; }
  .history td.c-time { grid-area: time; align-self: center; }
  .history td.c-status { grid-area: status; }
  .history td.out { grid-area: out; min-width: 0; }
  .history tr.focused { background: var(--row-selected); box-shadow: inset 2px 0 0 var(--accent); }
  .history tr.focused td { background: none; box-shadow: none; }
}
</style>
