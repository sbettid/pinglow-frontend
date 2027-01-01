<template>
  <v-app>
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" :class="{ llama: llamaMode }">
          <img v-if="llamaMode" :src="llamaFavicon(problemCount ? '#d63b6a' : '#3b6cff', { sunglasses: true, worried: problemCount > 0 })" width="24" height="24" alt="" />
          <img v-else src="/pinglow-mark.svg" width="22" height="22" alt="" />
        </span>
        <span class="brand-name">{{ llamaMode ? 'Pingllama' : 'Pinglow' }}</span>
      </div>
      <div v-if="auth.isAuthenticated" class="search">
        <v-icon icon="mdi-magnify" size="18" class="search-icon" />
        <input
          ref="searchInput"
          v-model="searchQuery"
          type="search"
          placeholder="Search checks and groups"
          aria-label="Search checks and groups"
        />
        <kbd v-if="!searchQuery">/</kbd>
      </div>
      <div class="topbar-right">
        <template v-if="auth.isAuthenticated">
          <span class="updated" :title="lastUpdated ? new Date(lastUpdated).toLocaleString() : ''">
            <span class="live" :class="{ stale: refreshError }" />
            {{ refreshError ? 'Refresh failed' : lastUpdated ? `Updated ${formatRelative(new Date(lastUpdated).toISOString(), now)}` : 'Loading…' }}
          </span>
          <button class="btn ghost icon" aria-label="Refresh" :disabled="refreshing" @click="refresh">
            <v-icon icon="mdi-refresh" size="18" :class="{ spin: refreshing }" />
          </button>
        </template>
        <template v-if="auth.user">
          <span class="user"><v-icon icon="mdi-account-circle-outline" size="18" /> {{ auth.user.user }} <span class="role">{{ auth.user.role }}</span></span>
          <button class="btn ghost icon" aria-label="Log out" @click="signOut"><v-icon icon="mdi-logout" size="18" /></button>
        </template>
        <button v-else-if="!auth.loading" class="btn" @click="auth.login"><v-icon icon="mdi-login" size="16" /> Sign in</button>
      </div>
    </header>

    <div v-if="auth.isAuthenticated && offline" class="banner tone-critical" role="alert">
      <v-icon icon="mdi-lan-disconnect" size="18" />
      <span>
        <b>Can't reach Pinglow.</b>
        {{ lastUpdated ? `Showing data from ${formatRelative(new Date(lastUpdated).toISOString(), now)}.` : 'No data loaded yet.' }}
        Retrying every 30 s.
      </span>
      <span class="spacer" />
      <button class="btn" :disabled="refreshing" @click="refresh"><v-icon icon="mdi-refresh" size="16" :class="{ spin: refreshing }" /> Retry now</button>
    </div>
    <div v-else-if="auth.isAuthenticated && failedChecks > 0" class="banner tone-warning" role="status">
      <v-icon icon="mdi-alert-outline" size="18" />
      <span>The status of {{ failedChecks }} {{ failedChecks === 1 ? 'check' : 'checks' }} couldn't be loaded; {{ failedChecks === 1 ? 'it is' : 'they are' }} not shown.</span>
    </div>

    <main class="page">
      <div v-if="auth.loading" class="state"><v-progress-circular indeterminate size="28" width="2" /></div>
      <div v-else-if="!auth.isAuthenticated" class="state">
        <v-icon icon="mdi-shield-lock-outline" size="32" />
        <p>Sign in to view the checks.</p>
        <button class="btn primary" @click="auth.login">Sign in</button>
      </div>

      <template v-else>
        <nav v-if="auth.isAdmin" class="page-tabs" aria-label="Main navigation">
          <button :class="{ active: activePanel === 'checks' }" @click="activePanel = 'checks'">Checks</button>
          <button :class="{ active: activePanel === 'agents' }" @click="activePanel = 'agents'">Agents</button>
        </nav>

        <template v-if="activePanel === 'checks'">
        <section v-if="llamaMode" class="llama-card" :class="problemCount ? 'tone-warning' : 'tone-ok'">
          <LlamaSvg :size="72" sunglasses :worried="problemCount > 0" />
          <div>
            <p class="llama-title">{{ problemCount === 0 ? 'Zero drama, maximum llama.' : `Alpacalypse now: ${problemCount} ${problemCount === 1 ? 'fluffball' : 'fluffballs'} down.` }}</p>
            <p class="faint">{{ problemCount ? `${problemCount} ${problemCount === 1 ? 'check needs' : 'checks need'} you.` : 'Every check is grazing peacefully.' }}</p>
          </div>
          <span class="spacer" />
          <button v-if="problemCount" class="btn" @click="showProblems">Show {{ problemCount === 1 ? 'it' : 'them' }}</button>
        </section>

        <section class="summary" aria-label="Status summary">
          <div class="summary-total">
            <span class="summary-value">{{ searched.length }}</span>
            <span class="summary-label">{{ searching ? `of ${checksWithStatus.length} checks` : 'checks' }}</span>
          </div>
          <button
            v-for="s in summary"
            :key="s.key"
            class="summary-item"
            :class="[`tone-${s.tone}`, { active: statusFilter.has(s.key), zero: s.count === 0 }]"
            :aria-pressed="statusFilter.has(s.key)"
            :title="`Show only ${s.label}`"
            @click="toggleStatus(s.key)"
          >
            <span class="summary-dot" />
            <span class="summary-value">{{ s.count }}</span>
            <span class="summary-label">{{ s.label }}</span>
          </button>
          <button v-if="statusFilter.size > 0" class="btn ghost clear" @click="statusFilter = new Set()">
            <v-icon icon="mdi-close" size="14" /> Clear filter
          </button>
        </section>

        <section class="table-card">
          <div class="table-toolbar">
            <span class="table-title">Checks</span>
            <span class="faint">{{ visibleCount }} shown</span>
            <span class="spacer" />
            <div class="ranges" role="tablist" aria-label="History range">
              <button
                v-for="r in RANGES"
                :key="r.label"
                class="range"
                :class="{ active: range === r.label }"
                role="tab"
                :aria-selected="range === r.label"
                @click="setRange(r.label)"
              >{{ r.label }}</button>
            </div>
            <button
              class="btn ghost icon hide-narrow"
              :class="{ on: compact }"
              :title="compact ? 'Comfortable rows' : 'Compact rows'"
              :aria-pressed="compact"
              @click="toggleCompact"
            ><v-icon :icon="compact ? 'mdi-view-agenda-outline' : 'mdi-view-headline'" size="17" /></button>
            <button class="btn ghost hide-narrow" @click="expandAll"><v-icon icon="mdi-unfold-more-horizontal" size="16" /> Expand</button>
            <button class="btn ghost hide-narrow" @click="collapseAll"><v-icon icon="mdi-unfold-less-horizontal" size="16" /> Collapse</button>
          </div>

          <div v-if="loadingChecks" class="state small"><v-progress-linear indeterminate color="primary" /></div>
          <div v-else-if="sections.length === 0" class="state small">
            <v-icon icon="mdi-magnify-close" size="26" />
            <p>No checks match the current search or filter.</p>
          </div>

          <table v-else class="checks" :class="{ compact }">
            <colgroup>
              <col class="w-status" /><col class="w-name" /><col /><col class="w-target" /><col class="w-interval" /><col class="w-last" /><col class="w-last" />
            </colgroup>
            <thead>
              <tr>
                <th>Status</th><th>Check</th><th><div class="th-split"><span>History · {{ range }}</span><span>Latest</span></div></th><th>Runs on</th><th class="num">Interval</th><th class="num">Last run</th><th class="num">Next run</th>
              </tr>
            </thead>
            <TransitionGroup v-for="section in sections" :key="section.id" tag="tbody" name="row">
              <tr :key="`group-${section.id}`" class="group-row" @click="toggleGroup(section.id)">
                <td :colspan="narrow ? 3 : 2">
                  <div class="group-cell">
                    <v-icon :icon="isCollapsed(section.id) ? 'mdi-chevron-right' : 'mdi-chevron-down'" size="18" class="chev" />
                    <v-icon
                      :icon="section.id === UNGROUPED ? 'mdi-folder-outline' : 'mdi-folder'"
                      size="17"
                      class="folder"
                      :class="`tone-${section.tone}`"
                      :title="`Overall: ${statusMeta(section.checks[0]?.status).label}`"
                    />
                    <span class="group-name">{{ section.name }}</span>
                    <span class="faint">{{ section.checks.length }} {{ section.checks.length === 1 ? 'check' : 'checks' }}</span>
                    <span class="group-counts">
                      <span
                        v-for="c in section.counts.filter(c => c.key !== 'Ok')"
                        :key="c.key"
                        class="mini"
                        :class="`tone-${c.tone}`"
                        :title="`${c.count} ${c.label}`"
                      >{{ c.count }}</span>
                    </span>
                  </div>
                </td>
                <td class="group-uptime" :title="section.uptime.total ? `${section.uptime.ok} of ${section.uptime.total} results OK over ${range}` : ''">
                  <template v-if="section.uptime.total">{{ formatAvailability(section.uptime.ok / section.uptime.total) }}<span class="up"> up</span></template>
                </td>
                <td v-if="!narrow" colspan="4" />
              </tr>
              <template v-if="!isCollapsed(section.id)">
                <tr
                  v-for="check in section.checks"
                  :key="check.check_name"
                  class="check-row"
                  :class="[`tone-${statusMeta(check.status).tone}`, { selected: selectedName === check.check_name, flash: flashing.has(check.check_name) }]"
                  tabindex="0"
                  @click="select(check)"
                  @keydown.enter="select(check)"
                >
                  <td :title="since[check.check_name] ? `${statusMeta(check.status).label} since ${formatDateTime(new Date(since[check.check_name]!).toISOString())}` : ''">
                    <span class="status-pill" :class="`tone-${statusMeta(check.status).tone}`" :aria-label="statusMeta(check.status).label"><span class="pill-label">{{ statusMeta(check.status).label }}</span></span>
                    <span v-if="check.status !== 'Ok' && since[check.check_name]" class="since">{{ formatDuration(now - since[check.check_name]!) }}</span>
                  </td>
                  <td>
                    <div class="name-cell">
                      <span class="kind" :title="checkKind(check).label"><v-icon :icon="checkKind(check).icon" size="16" /></span>
                      <span class="name-block">
                        <span class="name" :title="check.check_name">{{ check.check_name }}</span>
                        <span v-if="check.status !== 'Ok'" class="narrow-meta" :class="`tone-${statusMeta(check.status).tone}`">
                          {{ statusMeta(check.status).label }}<template v-if="since[check.check_name]"> · {{ formatDuration(now - since[check.check_name]!) }}</template>
                        </span>
                      </span>
                      <span v-if="muteLabel(check)" class="muted-tag" :title="muteTitle(check)">
                        <v-icon icon="mdi-bell-off-outline" size="13" /> <span class="mute-text">{{ muteLabel(check) }}</span>
                      </span>
                    </div>
                  </td>
                  <td><TrendCell :trend="trends[check.check_name]" :tone="statusMeta(check.status).tone" :output="check.output" @pick="t => openAt(check.check_name, t)" /></td>
                  <td class="faint">{{ targetLabel(check) }}</td>
                  <td class="num faint">{{ check.passive ? 'passive' : formatInterval(check.interval) }}</td>
                  <td class="num" :class="{ overdue: isOverdue(check) }" :title="check.timestamp ? formatDateTime(check.timestamp) : 'Never run'">
                    {{ formatRelative(check.timestamp, now) }}
                  </td>
                  <td class="num"><NextRun :check="check" :now="now" /></td>
                </tr>
              </template>
            </TransitionGroup>
          </table>
        </section>

        <section class="table-card events-card">
          <div class="table-toolbar">
            <span class="table-title">Recent events</span>
            <span class="faint">state changes · {{ range }}</span>
            <span class="spacer" />
            <button v-if="recentEvents.length > EVENTS_SHOWN" class="btn ghost" @click="allEvents = !allEvents">
              {{ allEvents ? 'Show fewer' : `Show all ${recentEvents.length}` }}
            </button>
          </div>
          <div v-if="recentEvents.length === 0" class="state small">
            <v-icon icon="mdi-check-circle-outline" size="24" />
            <p>No state changes in the last {{ range }}.</p>
          </div>
          <table v-else class="events">
            <colgroup><col class="w-ev-time" /><col class="w-name" /><col class="w-ev-change" /><col class="w-ev-dur" /><col /></colgroup>
            <thead><tr><th>Time</th><th>Check</th><th>Change</th><th class="num">Duration</th><th>Output</th></tr></thead>
            <tbody>
              <tr
                v-for="e in (allEvents ? recentEvents : recentEvents.slice(0, EVENTS_SHOWN))"
                :key="`${e.check}-${e.time}`"
                class="check-row"
                tabindex="0"
                @click="openAt(e.check, e.time + 1)"
                @keydown.enter="openAt(e.check, e.time + 1)"
              >
                <td :title="formatDateTime(new Date(e.time).toISOString())">
                  {{ formatClock(e.time, now) }} <span class="faint">· {{ formatRelative(new Date(e.time).toISOString(), now) }}</span>
                </td>
                <td>
                  <div class="name-cell">
                    <span class="kind"><v-icon :icon="eventKind(e.check).icon" size="16" /></span>
                    <span class="name">{{ e.check }}</span>
                  </div>
                </td>
                <td>
                  <span class="change">
                    <span class="status-pill" :class="`tone-${statusMeta(e.from).tone}`">{{ statusMeta(e.from).label }}</span>
                    <v-icon icon="mdi-arrow-right" size="14" class="faint" />
                    <span class="status-pill" :class="`tone-${statusMeta(e.to).tone}`">{{ statusMeta(e.to).label }}</span>
                  </span>
                </td>
                <td class="num" :class="{ ongoing: e.until === null && e.to !== 'Ok' }">
                  {{ e.until !== null ? formatDuration(e.until - e.time) : e.to === 'Ok' ? '—' : `ongoing · ${formatDuration(now - e.time)}` }}
                </td>
                <td class="mono faint ev-out" :title="e.output">{{ e.output }}</td>
              </tr>
            </tbody>
          </table>
        </section>
        </template>
        <AgentPanel v-else :can-manage="auth.isAdmin" />
      </template>
    </main>

    <CheckDetail
      v-model:open="detailOpen"
      :check="selectedCheck"
      :can-operate="auth.canOperate"
      :now="now"
      :focus="focus"
      :trend="selectedName ? trends[selectedName] : undefined"
      :events="selectedName ? events[selectedName] ?? [] : []"
      :range="range"
      @pick="t => selectedName && openAt(selectedName, t)"
      @refresh="refreshOne"
    />
  </v-app>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import CheckDetail from './components/CheckDetail.vue'
import AgentPanel from './components/AgentPanel.vue'
import TrendCell from './components/TrendCell.vue'
import NextRun from './components/NextRun.vue'
import type { Check, CheckWithStatus } from '@/types/Check'
import { getCheckHistory, getCheckPerformanceData, getChecks, getCheckStatus } from './api/pinglow'
import { barsFromHistory, formatAvailability, historySize, okCounts, statusCounts, RANGES, rangeMs, sparkFromPerf, type RangeLabel, type Trend } from './utils/trend'
import { eventsFromStateChanges, type StateEvent } from './utils/events'
import { useAuthStore } from './stores/auth'
import { filterChecks } from './utils/checkGroups'
import { compareByStatus, isLlama, llamaMode, STATUS_ORDER, statusMeta, type StatusKey } from './utils/status'
import LlamaSvg from './components/LlamaSvg.vue'
import { llamaFavicon } from './utils/llama'
import { markFavicon } from './utils/brand'
import { checkKind } from './utils/kind'
import { formatClock, formatDateTime, formatDuration, formatInterval, formatRelative } from './utils/Datetime'

const REFRESH_MS = 30_000
const EVENTS_SHOWN = 10
const UNGROUPED = '__ungrouped__'

const auth = useAuthStore()
const activePanel = ref<'checks' | 'agents'>('checks')
const checks = ref<Check[]>([])
const checksWithStatus = ref<CheckWithStatus[]>([])
const loadingChecks = ref(true)
const refreshing = ref(false)
const refreshError = ref(false)
const lastUpdated = ref<number | null>(null)
const now = ref(Date.now())
const searchQuery = ref('')
const searchInput = ref<HTMLInputElement | null>(null)
const statusFilter = ref(new Set<StatusKey>())
const collapsed = ref(new Set<string>())
const selectedName = ref<string | null>(null)
const detailOpen = ref(false)
const trends = ref<Record<string, Trend>>({})
const events = ref<Record<string, StateEvent[]>>({})
const allEvents = ref(false)
const offline = ref(false)
const failedChecks = ref(0)
const narrowQuery = window.matchMedia('(max-width: 900px)')
const narrow = ref(narrowQuery.matches)
narrowQuery.addEventListener('change', e => { narrow.value = e.matches })
const since = ref<Record<string, number>>({})
const flashing = ref(new Set<string>())
const compact = ref(localStorage.getItem('pinglow.compact') === '1')
function toggleCompact() {
  compact.value = !compact.value
  localStorage.setItem('pinglow.compact', compact.value ? '1' : '0')
}
const focus = ref<{ name: string; index: number; nonce: number } | null>(null)
const range = ref<RangeLabel>((RANGES.map(r => r.label) as string[]).includes(localStorage.getItem('pinglow.range') ?? '') ? localStorage.getItem('pinglow.range') as RangeLabel : '24h')

function setRange(label: RangeLabel) {
  if (range.value === label) return
  range.value = label
  localStorage.setItem('pinglow.range', label)
  void loadTrends()
}

const selectedCheck = computed(() => checksWithStatus.value.find(c => c.check_name === selectedName.value) ?? null)

// The search narrows the summary too; the status filter doesn't, so its buttons keep showing what each would select.
const searched = computed(() => {
  const { groups, ungrouped } = filterChecks(checksWithStatus.value, llamaMode.value ? '' : searchQuery.value)
  return [...groups.flatMap(g => g.checks), ...ungrouped]
})
const searching = computed(() => searched.value.length !== checksWithStatus.value.length)

const summary = computed(() => STATUS_ORDER.map(key => ({
  ...statusMeta(key),
  count: searched.value.filter(c => statusMeta(c.status).key === key).length,
})))

const sections = computed(() => {
  const filtered = statusFilter.value.size
    ? checksWithStatus.value.filter(c => statusFilter.value.has(statusMeta(c.status).key))
    : checksWithStatus.value
  const { groups, ungrouped } = filterChecks(filtered, llamaMode.value ? '' : searchQuery.value)
  const all = [
    ...groups.map(g => ({ id: g.id, name: g.name, checks: g.checks })),
    ...(ungrouped.length ? [{ id: UNGROUPED, name: 'Ungrouped', checks: ungrouped }] : []),
  ]
  return all
    .map(s => {
      const sorted = [...s.checks].sort(compareByStatus)
      return {
        ...s,
        checks: sorted,
        worst: statusMeta(sorted[0]?.status).rank,
        tone: statusMeta(sorted[0]?.status).tone,
        uptime: sorted.reduce((u, c) => {
          const t = trends.value[c.check_name]
          return t ? { ok: u.ok + t.ok, total: u.total + t.total } : u
        }, { ok: 0, total: 0 }),
        counts: STATUS_ORDER
          .map(key => ({ ...statusMeta(key), count: sorted.filter(c => statusMeta(c.status).key === key).length }))
          .filter(c => c.count > 0),
      }
    })
    .sort((a, b) => a.worst - b.worst || (a.id === UNGROUPED ? 1 : 0) - (b.id === UNGROUPED ? 1 : 0) || a.name.localeCompare(b.name))
})

const visibleCount = computed(() => sections.value.reduce((n, s) => n + s.checks.length, 0))

function toggleStatus(key: StatusKey) {
  const next = new Set(statusFilter.value)
  next.has(key) ? next.delete(key) : next.add(key)
  statusFilter.value = next
}
const isCollapsed = (id: string) => collapsed.value.has(id)
function toggleGroup(id: string) {
  const next = new Set(collapsed.value)
  next.has(id) ? next.delete(id) : next.add(id)
  collapsed.value = next
}
const expandAll = () => { collapsed.value = new Set() }
const collapseAll = () => { collapsed.value = new Set(sections.value.map(s => s.id)) }

function select(check: CheckWithStatus) {
  focus.value = null
  selectedName.value = check.check_name
  detailOpen.value = true
}

// Opens the detail on the newest result before `time`.
function openAt(name: string, time: number) {
  const times = trends.value[name]?.resultTimes ?? []
  focus.value = { name, index: times.filter(t => t >= time).length, nonce: Date.now() }
  selectedName.value = name
  detailOpen.value = true
}

const recentEvents = computed(() => {
  const since = now.value - rangeMs(range.value)
  return Object.values(events.value).flat().filter(e => e.time >= since).sort((a, b) => b.time - a.time)
})

function eventKind(name: string) {
  return checkKind(checksWithStatus.value.find(c => c.check_name === name) ?? {})
}

function muteTitle(check: CheckWithStatus): string {
  const until = check.notifications_muted_until ? Date.parse(String(check.notifications_muted_until)) : NaN
  return Number.isNaN(until) ? 'Notifications muted' : `Notifications muted until ${formatClock(until, now.value)}`
}

function muteLabel(check: CheckWithStatus): string {
  if (!check.notifications_muted) return ''
  if (!check.notifications_muted_until) return 'muted'
  const until = Date.parse(String(check.notifications_muted_until))
  if (Number.isNaN(until)) return 'muted'
  return until > now.value ? formatDuration(until - now.value) : ''
}

const worstTone = computed(() => {
  if (offline.value) return 'stale'
  const worst = [...checksWithStatus.value].sort(compareByStatus)[0]
  return worst ? statusMeta(worst.status).tone : 'ok'
})
const problemCount = computed(() => checksWithStatus.value.filter(c => ['critical', 'error', 'warning'].includes(statusMeta(c.status).tone)).length)

watch(searchQuery, q => { llamaMode.value = isLlama(q) })

function showProblems() {
  statusFilter.value = new Set<StatusKey>(['Critical', 'CheckError', 'Warning'])
}

watch([worstTone, problemCount, offline, llamaMode], ([tone, count, down, llama]) => {
  const name = llama ? 'Pingllama' : 'Pinglow'
  document.title = down ? `Unreachable · ${name}` : count ? `(${count}) ${name}` : name
  const css = getComputedStyle(document.documentElement)
  const color = tone === 'ok' ? css.getPropertyValue('--accent') : css.getPropertyValue(`--${tone}`)
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (!link) {
    link = document.createElement('link')
    link.rel = 'icon'
    document.head.appendChild(link)
  }
  link.type = 'image/svg+xml'
  link.href = llama
    ? llamaFavicon(color.trim() || '#2e5bff', { sunglasses: true, worried: count > 0 || down })
    : markFavicon(tone === 'ok' ? undefined : color.trim() || undefined)
}, { immediate: true })

watch(detailOpen, open => {
  const hash = open && selectedName.value ? `#check=${encodeURIComponent(selectedName.value)}` : ''
  if (location.hash !== hash) history.replaceState(null, '', hash || location.pathname + location.search)
})

function openFromHash() {
  const m = location.hash.match(/^#check=(.+)$/)
  if (m) { selectedName.value = decodeURIComponent(m[1]!); detailOpen.value = true }
}

function targetLabel(check: CheckWithStatus): string {
  const runOn = check.run_on ?? 'cluster'
  return runOn.startsWith('agent/') ? `agent ${runOn.slice(6)}` : runOn
}

function isOverdue(check: CheckWithStatus): boolean {
  if (check.passive || !check.interval || !check.timestamp) return false
  return now.value - new Date(check.timestamp).getTime() > check.interval * 3 * 1000
}

async function fetchStatus(check: Check): Promise<CheckWithStatus> {
  const raw = await getCheckStatus(check) as CheckWithStatus | CheckWithStatus[]
  const status = Array.isArray(raw) ? raw[0]! : raw
  return { ...status, group_id: check.group_id, group_name: check.group_name, interval: check.interval, kind: check.kind ?? status.kind }
}

async function refresh() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    checks.value = await getChecks()
    const results = await Promise.allSettled(checks.value.map(fetchStatus))
    const previous = new Map(checksWithStatus.value.map(c => [c.check_name, c.status]))
    checksWithStatus.value = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : [])
    const changed = checksWithStatus.value.filter(c => previous.has(c.check_name) && previous.get(c.check_name) !== c.status).map(c => c.check_name)
    if (changed.length) {
      flashing.value = new Set([...flashing.value, ...changed])
      window.setTimeout(() => {
        const next = new Set(flashing.value)
        changed.forEach(n => next.delete(n))
        flashing.value = next
      }, 2600)
    }
    lastUpdated.value = Date.now()
    failedChecks.value = results.filter(r => r.status === 'rejected').length
    refreshError.value = failedChecks.value > 0
    offline.value = false
    void loadTrends()
  } catch {
    refreshError.value = true
    offline.value = true
  } finally {
    refreshing.value = false
    loadingChecks.value = false
  }
}

// Only for checks with a new result since the last load: perf data is the whole retention.
async function loadTrends() {
  const label = range.value, ms = rangeMs(label)
  const stale = checksWithStatus.value.filter(c => {
    const t = trends.value[c.check_name]
    return !t || t.timestamp !== c.timestamp || t.range !== label
  })
  await Promise.allSettled(stale.map(async check => {
    const [history, perf, changes] = await Promise.all([
      getCheckHistory(check, 1, historySize(ms, check.interval), false),
      getCheckPerformanceData(check).catch(() => ({})),
      getCheckHistory(check, 1, 100, true).catch(() => null),
    ])
    if (changes) {
      events.value = { ...events.value, [check.check_name]: eventsFromStateChanges(check.check_name, changes.history) }
      const latest = changes.history[0]
      if (latest) since.value = { ...since.value, [check.check_name]: Date.parse(latest.timestamp) }
    }
    if (range.value !== label) return
    const end = Date.now()
    trends.value = {
      ...trends.value,
      [check.check_name]: {
        timestamp: check.timestamp,
        range: label,
        bars: barsFromHistory(history.history, ms, end, check.interval),
        ...okCounts(history.history, ms, end),
        counts: statusCounts(history.history, ms, end),
        end,
        resultTimes: history.history.map(e => Date.parse(e.timestamp)),
        ...sparkFromPerf(perf, ms),
      },
    }
  }))
}

async function refreshOne(name: string) {
  const check = checks.value.find(c => c.check_name === name)
  if (!check) return
  const updated = await fetchStatus(check)
  const i = checksWithStatus.value.findIndex(c => c.check_name === name)
  if (i >= 0) checksWithStatus.value[i] = updated
}

function onKey(e: KeyboardEvent) {
  const typing = e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
  if (e.key === '/' && !typing) { e.preventDefault(); searchInput.value?.focus() }
  if (e.key === 'Escape' && detailOpen.value) detailOpen.value = false
}

let refreshTimer: number | undefined
let clockTimer: number | undefined
onMounted(async () => {
  window.addEventListener('keydown', onKey)
  clockTimer = window.setInterval(() => { now.value = Date.now() }, 1000)
  await auth.hydrate()
  if (!auth.isAuthenticated) return
  await refresh()
  openFromHash()
  refreshTimer = window.setInterval(() => { if (!document.hidden) void refresh() }, REFRESH_MS)
})
onUnmounted(() => {
  window.removeEventListener('keydown', onKey)
  window.clearInterval(refreshTimer)
  window.clearInterval(clockTimer)
})

async function signOut() { await auth.logout() }
</script>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 10; height: 52px; display: flex; align-items: center; gap: 20px; padding: 0 20px;
  background: var(--surface); border-bottom: 1px solid var(--border);
}
.brand { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
.brand-mark { width: 24px; height: 24px; display: grid; place-items: center; border-radius: 6px; }
.brand-mark.llama { background: transparent; overflow: hidden; }
.llama-card {
  display: flex; align-items: center; gap: 16px; padding: 12px 18px; border-radius: 8px;
  border: 1px solid color-mix(in srgb, var(--tone) 35%, transparent); background: var(--tone-bg);
}
.llama-card p { margin: 0; }
.llama-title { font-size: 16px; font-weight: 650; color: var(--tone); }
.brand-name { font-weight: 650; font-size: 15px; letter-spacing: -0.01em; }
.search {
  position: relative; flex: 0 1 420px; display: flex; align-items: center; height: 32px;
  border: 1px solid var(--border-strong); border-radius: var(--radius); background: var(--surface-2);
}
.search:focus-within { border-color: var(--accent); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 18%, transparent); }
.search-icon { margin: 0 6px 0 9px; color: var(--text-3); }
.search input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: var(--text); font: inherit; font-size: 13px; }
.search kbd { margin-right: 8px; padding: 0 5px; border: 1px solid var(--border-strong); border-radius: 4px; font: 11px var(--font-mono); color: var(--text-3); }
.topbar-right { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.page-tabs { display: flex; gap: 4px; margin: 0 0 18px; border-bottom: 1px solid var(--border); }
.page-tabs button { padding: 9px 14px; border: 0; border-bottom: 2px solid transparent; background: transparent; color: var(--text-3); cursor: pointer; }
.page-tabs button.active { border-bottom-color: var(--accent); color: var(--text); font-weight: 650; }
.updated { display: inline-flex; align-items: center; gap: 7px; font-size: 12.5px; color: var(--text-3); margin-right: 2px; }
.live { width: 7px; height: 7px; border-radius: 50%; background: var(--ok); box-shadow: 0 0 0 3px var(--ok-bg); }
.live.stale { background: var(--warning); box-shadow: 0 0 0 3px var(--warning-bg); }
.user { display: inline-flex; align-items: center; gap: 6px; margin-left: 10px; padding-left: 14px; border-left: 1px solid var(--border); font-size: 13px; color: var(--text-2); }
.role { padding: 0 6px; border-radius: 4px; background: var(--pending-bg); font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; }
.spin { animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

.page { width: 100%; box-sizing: border-box; max-width: 1920px; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
.state { display: flex; flex-direction: column; align-items: center; gap: 12px; padding: 96px 0; color: var(--text-3); }
.state.small { padding: 48px 0; }
.state p { margin: 0; }
.faint { color: var(--text-3); }
.spacer { flex: 1; }

.summary { display: flex; flex-wrap: wrap; align-items: stretch; gap: 8px; }
.summary-total, .summary-item {
  display: flex; align-items: baseline; gap: 8px; padding: 10px 16px; min-width: 120px;
  background: var(--surface); border: 1px solid var(--border); border-radius: 8px;
}
.summary-total { border-color: transparent; background: transparent; padding-left: 4px; min-width: 0; }
.summary-item { position: relative; cursor: pointer; font: inherit; color: var(--text); text-align: left; }
.summary-item:hover { border-color: var(--border-strong); }
.summary-item.active { border-color: var(--tone); box-shadow: inset 0 0 0 1px var(--tone); }
.summary-item.zero { color: var(--text-3); }
.summary-item.zero .summary-dot { opacity: 0.35; }
.summary-dot { align-self: center; width: 8px; height: 8px; border-radius: 50%; background: var(--tone); }
.summary-item:not(.zero) .summary-value { color: var(--tone); }
.summary-value { font-size: 20px; font-weight: 650; letter-spacing: -0.02em; font-variant-numeric: tabular-nums; }
.summary-label { font-size: 12.5px; color: var(--text-2); }
.clear { align-self: center; }

.table-card { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; overflow: hidden; }
.table-toolbar { display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 16px; border-bottom: 1px solid var(--border); }
.table-title { font-weight: 600; font-size: 14px; }

.checks { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; }
.w-status { width: 168px; } .w-name { width: 300px; } .w-target { width: 120px; } .w-interval { width: 84px; } .w-last { width: 104px; }
.checks th {
  position: sticky; top: 52px; z-index: 1; text-align: left; padding: 8px 12px; background: var(--surface-2);
  border-bottom: 1px solid var(--border); font-size: 11.5px; font-weight: 500; color: var(--text-3);
  text-transform: uppercase; letter-spacing: 0.05em;
}
.checks td { padding: 0 12px; height: 40px; border-bottom: 1px solid var(--border); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.num { text-align: right; font-variant-numeric: tabular-nums; }
.checks th.num { text-align: right; }

.group-row { cursor: pointer; background: var(--surface-2); }
.group-row td { height: 36px; }
.group-row:hover { background: var(--row-hover); }
.group-cell { display: flex; align-items: center; gap: 8px; }
.chev { color: var(--text-3); }
.group-name { font-weight: 600; }
.group-counts { display: inline-flex; gap: 4px; margin-left: 6px; }
.mini { min-width: 20px; padding: 0 6px; border-radius: 999px; text-align: center; font-size: 11px; font-weight: 600; color: var(--tone); background: var(--tone-bg); }

.check-row { cursor: pointer; outline: none; }
.check-row:hover { background: var(--row-hover); }
.check-row:focus-visible { box-shadow: inset 2px 0 0 var(--accent); }
.check-row.selected { background: var(--row-selected); }
.check-row td:first-child { padding-left: 36px; }
.name-cell { display: flex; align-items: center; gap: 8px; min-width: 0; }
.kind {
  flex: 0 0 auto; width: 24px; height: 24px; display: grid; place-items: center;
  border: 1px solid var(--border); border-radius: 5px; background: var(--surface-2); color: var(--text-2);
}
.name { font-weight: 500; overflow: hidden; text-overflow: ellipsis; }
.name-block { display: flex; flex-direction: column; min-width: 0; }
.narrow-meta { display: none; font-size: 11.5px; font-weight: 500; color: var(--tone); }
.overdue { color: var(--warning); font-weight: 500; }
.folder { color: var(--tone); }
.folder.tone-ok { color: color-mix(in srgb, var(--ok) 75%, transparent); }
.banner {
  display: flex; align-items: center; gap: 10px; padding: 9px 20px;
  background: var(--tone-bg); color: var(--tone); border-bottom: 1px solid color-mix(in srgb, var(--tone) 30%, transparent); font-size: 13px;
}
.banner b { font-weight: 600; }
.th-split { display: flex; justify-content: space-between; gap: 12px; }
.group-uptime .up { color: var(--text-3); font-weight: 400; }
.group-uptime { text-align: right; padding-right: 12px !important; font-size: 12px; font-weight: 500; font-variant-numeric: tabular-nums; }
.muted-tag {
  flex: 0 0 auto; display: inline-flex; align-items: center; gap: 3px; padding: 0 6px; height: 18px; border-radius: 4px;
  background: var(--pending-bg); color: var(--text-2); font-size: 11px; font-weight: 500;
}
.events { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 13px; }
.w-ev-time { width: 230px; } .w-ev-change { width: 190px; } .w-ev-dur { width: 130px; }
.events th {
  text-align: left; padding: 8px 12px; background: var(--surface-2); font-size: 11.5px; font-weight: 500; letter-spacing: 0.05em;
  text-transform: uppercase; color: var(--text-3); border-bottom: 1px solid var(--border);
}
.events th.num { text-align: right; }
.events td { padding: 0 12px; height: 40px; border-bottom: 1px solid var(--border); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.events tr:last-child td { border-bottom: 0; }
.events .check-row td:first-child { padding-left: 16px; }
.change { display: inline-flex; align-items: center; gap: 6px; }
.ongoing { color: var(--critical); font-weight: 500; }
.ev-out { font-size: 12px; }
.since { margin-left: 6px; font-size: 11.5px; font-weight: 500; color: var(--tone); font-variant-numeric: tabular-nums; }
.btn.on { color: var(--accent); background: var(--row-selected); }
.checks.compact td { height: 30px; }
.checks.compact .group-row td { height: 28px; }
.checks.compact .kind { transform: scale(0.85); }
.checks.compact :deep(.trend), .checks.compact :deep(.spark) { height: 20px; }
.check-row.flash td { animation: flash 2.6s ease-out; }
@keyframes flash { 0%, 30% { background: var(--tone-bg); } 100% { background: transparent; } }
.row-move { transition: transform 0.45s ease; }
.row-enter-active, .row-leave-active { transition: opacity 0.2s ease; }
.row-enter-from, .row-leave-to { opacity: 0; }
.row-leave-active { display: none; }
.ranges { display: inline-flex; border: 1px solid var(--border-strong); border-radius: var(--radius); overflow: hidden; margin-right: 6px; }
.range {
  height: 28px; padding: 0 11px; border: 0; border-right: 1px solid var(--border);
  background: var(--surface); color: var(--text-2); font: inherit; font-size: 12.5px; font-weight: 500; cursor: pointer;
}
.range:last-child { border-right: 0; }
.range:hover { color: var(--text); background: var(--row-hover); }
.range.active { background: var(--row-selected); color: var(--accent); }

@media (max-width: 900px) {
  .topbar { gap: 10px; padding: 0 12px; }
  .brand-name, .updated, .user { display: none; }
  .search { flex: 1 1 auto; min-width: 0; }
  .search kbd { display: none; }
  .topbar-right { gap: 2px; flex: 0 0 auto; }
  .page { padding: 12px; }
  .summary-item { min-width: 0; flex: 1 1 30%; padding: 8px 10px; }
  .summary-total { display: none; }
  .w-target, .w-interval { width: 0; }
  .hide-narrow { display: none; }
  .group-uptime { display: none; }
  .events, .events tbody { display: block; }
  .events thead, .events colgroup, .events td:nth-child(5) { display: none; }
  .events tr {
    display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: 4px 12px;
    grid-template-areas: "name change" "time dur"; padding: 10px 12px; border-bottom: 1px solid var(--border);
  }
  .events tr:last-child { border-bottom: 0; }
  .events td { display: block; height: auto; padding: 0; border: 0; }
  .events td:nth-child(1) { grid-area: time; font-size: 12px; color: var(--text-2); }
  .events td:nth-child(2) { grid-area: name; }
  .events td:nth-child(3) { grid-area: change; }
  .events td:nth-child(4) { grid-area: dur; font-size: 12px; }
  .checks th:nth-child(3), .checks td:nth-child(3),
  .checks th:nth-child(4), .checks td:nth-child(4),
  .checks th:nth-child(5), .checks td:nth-child(5),
  .checks th:nth-child(7), .checks td:nth-child(7) { display: none; }
  .check-row td:first-child { padding-left: 12px; }
  .checks { table-layout: auto; }
  .checks col { width: auto !important; }
  .checks th, .checks td { white-space: nowrap; }
  .checks td:nth-child(2) { width: 100%; max-width: 0; }
  .checks th:nth-child(1), .checks td:nth-child(1), .checks th:nth-child(6), .checks td:nth-child(6) { width: 1%; }
  .table-toolbar .btn { padding: 0 6px; }
  .checks .status-pill { padding: 0; width: 18px; height: 18px; justify-content: center; }
  .checks .status-pill::before { width: 8px; height: 8px; }
  .checks .pill-label, .checks .since { display: none; }
  .checks th:nth-child(1) { font-size: 0; }
  .check-row td { height: auto; padding-top: 8px; padding-bottom: 8px; }
  .check-row td:nth-child(2) { white-space: normal; }
  .check-row .name { white-space: normal; overflow-wrap: anywhere; }
  .narrow-meta { display: block; }
  .checks .mute-text { display: none; }
  .checks .muted-tag { padding: 0 4px; }
}
</style>
