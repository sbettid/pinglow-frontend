<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { enqueueAgentUpdate, getAgents, getAgentVersions, type AgentStatus } from '@/api/pinglow'

const props = defineProps<{ canManage: boolean }>()
const agents = ref<AgentStatus[]>([])
const currentVersion = ref('')
const loading = ref(true)
const error = ref('')
const targetVersion = ref<Record<string, string>>({})
const availableVersions = ref<Record<string, string[]>>({})
const loadingVersions = ref(new Set<string>())
const versionErrors = ref<Record<string, string>>({})
const updating = ref(new Set<string>())
const choosingUpgrade = ref(new Set<string>())
const queuedTargets = ref<Record<string, string>>({})
let timer: number | undefined

const sortedAgents = computed(() => [...agents.value].sort((a, b) => a.agentId.localeCompare(b.agentId)))

async function load() {
  try {
    const response = await getAgents()
    agents.value = response.agents
    currentVersion.value = response.currentVersion
    for (const agent of agents.value) {
      if (!agent.upgradeAvailable && queuedTargets.value[agent.binding] === agent.version) {
        delete queuedTargets.value[agent.binding]
      }
    }
    error.value = ''
  } catch {
    error.value = 'Could not load agents.'
  } finally {
    loading.value = false
  }
}

async function update(agent: AgentStatus) {
  const version = targetVersion.value[agent.binding]?.trim()
  if (!version || agent.container) return
  updating.value.add(agent.binding)
  try {
    await enqueueAgentUpdate(agent.binding, version)
    queuedTargets.value[agent.binding] = version
    error.value = ''
  } catch {
    error.value = `Could not queue update for ${agent.agentId}.`
  } finally {
    updating.value.delete(agent.binding)
  }
}

async function chooseUpgrade(agent: AgentStatus) {
  loadingVersions.value.add(agent.binding)
  delete versionErrors.value[agent.binding]
  try {
    const versions = await getAgentVersions(agent.binding)
    availableVersions.value[agent.binding] = versions
    targetVersion.value[agent.binding] = versions[0] ?? currentVersion.value
    choosingUpgrade.value.add(agent.binding)
  } catch {
    versionErrors.value[agent.binding] = 'Could not load releases.'
  } finally {
    loadingVersions.value.delete(agent.binding)
  }
}

function confirmUpgrade(agent: AgentStatus) {
  choosingUpgrade.value.delete(agent.binding)
  void update(agent)
}

onMounted(() => {
  void load()
  timer = window.setInterval(() => void load(), 30_000)
})
onUnmounted(() => {
  if (timer) window.clearInterval(timer)
})
</script>

<template>
  <section class="table-card agents-card">
    <div class="table-toolbar">
      <span class="table-title">Agents</span>
      <span class="connection-summary"><span class="connection-count">{{ agents.length }}</span> {{ agents.length === 1 ? 'agent' : 'agents' }} connected</span>
      <span class="spacer" />
    </div>

    <div v-if="loading" class="state small"><v-progress-linear indeterminate color="primary" /></div>
    <div v-else-if="error" class="state small tone-critical">
      <v-icon icon="mdi-alert-circle-outline" size="26" />
      <p>{{ error }}</p>
    </div>
    <div v-else-if="sortedAgents.length === 0" class="state empty-agents">
      <v-icon icon="mdi-robot-outline" size="34" />
      <h2>No agents connected</h2>
      <p>Create an <code>ApiKeyBinding</code>, install the agent, and point it at this controller.</p>
      <a class="btn primary" href="/docs/deployment/agent" target="_blank">Agent installation guide</a>
    </div>
    <table v-else class="agents">
      <thead>
        <tr><th>Agent</th><th>Version</th><th>Targets</th><th>Type</th><th>Update</th></tr>
      </thead>
      <tbody>
        <tr v-for="agent in sortedAgents" :key="agent.binding">
          <td>
            <div class="agent-name-row">
              <span class="name">{{ agent.agentId }}</span>
              <span class="badge connected"><span class="status-dot" /> Connected</span>
              <span v-if="queuedTargets[agent.binding]" class="badge queued">Update queued · {{ queuedTargets[agent.binding] }}</span>
              <span v-else-if="agent.upgradeAvailable" class="badge upgrade">Upgrade available</span>
            </div>
            <div class="faint mono">{{ agent.binding }}</div>
          </td>
          <td>
            <span class="version">{{ agent.version }}</span>
            <span v-if="agent.upgradeAvailable" class="faint version-current">Controller: {{ currentVersion }}</span>
          </td>
          <td><span v-for="target in agent.targets" :key="target" class="target">{{ target }}</span></td>
          <td>
            <span v-if="agent.container" class="faint">Container · cannot self-update</span>
            <span v-else>Linux service</span>
          </td>
          <td>
            <template v-if="queuedTargets[agent.binding]">
              <span class="queued-status">Waiting for agent</span>
            </template>
            <template v-else-if="!agent.container && agent.upgradeAvailable">
              <div v-if="choosingUpgrade.has(agent.binding)" class="upgrade-picker">
                <select v-model="targetVersion[agent.binding]" aria-label="Target agent version">
                  <option
                    v-for="version in availableVersions[agent.binding]"
                    :key="version"
                    :value="version"
                  >{{ version }}</option>
                </select>
                <button class="btn primary" :disabled="!props.canManage || updating.has(agent.binding)" @click="confirmUpgrade(agent)">
                  {{ updating.has(agent.binding) ? 'Queued…' : 'Upgrade' }}
                </button>
              </div>
              <div v-else-if="versionErrors[agent.binding]" class="inline-error">
                {{ versionErrors[agent.binding] }}
                <button class="btn ghost" @click="chooseUpgrade(agent)">Retry</button>
              </div>
              <button v-else class="btn primary" :disabled="!props.canManage || loadingVersions.has(agent.binding)" @click="chooseUpgrade(agent)">
                {{ loadingVersions.has(agent.binding) ? 'Loading…' : 'Choose upgrade' }}
              </button>
            </template>
            <span v-else-if="!agent.container" class="faint">Up to date</span>
            <span v-else class="faint">Managed by its container platform</span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.agents-card { min-height: 240px; }
.connection-summary { display: inline-flex; align-items: baseline; gap: 6px; margin-left: 12px; padding: 4px 0; color: var(--text-3); }
.connection-count { color: var(--text); font-weight: 700; font-size: 15px; }
.agent-name-row { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; }
.badge { display: inline-flex; align-items: center; gap: 5px; padding: 3px 8px; border-radius: 999px; font-size: 11px; font-weight: 650; }
.badge.connected { color: #8be0b2; background: rgba(46, 160, 104, .16); }
.badge.upgrade { color: #ffd68a; background: rgba(202, 137, 31, .18); }
.badge.queued { color: #c7d2fe; background: rgba(99, 102, 241, .18); }
.queued-status { color: #c7d2fe; font-size: 12px; font-weight: 650; }
.status-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.version { display: block; font-weight: 650; }
.version-current { display: block; margin-top: 3px; }
.upgrade-picker { display: flex; gap: 7px; align-items: center; }
.upgrade-picker select { min-width: 112px; padding: 7px 9px; border: 1px solid var(--line); border-radius: 7px; background: var(--surface); color: var(--text); }
.inline-error { display: flex; align-items: center; gap: 6px; color: #ff9aa8; font-size: 12px; }
.agents { width: 100%; border-collapse: collapse; }
.agents th, .agents td { padding: 14px 18px; text-align: left; border-bottom: 1px solid var(--line); }
.agents th { color: var(--muted); font-size: 12px; text-transform: uppercase; }
.agents .name { font-weight: 650; }
.mono { font-family: monospace; font-size: 12px; }
.target { display: inline-block; margin: 2px 4px 2px 0; padding: 3px 7px; border-radius: 999px; color: #aebeff; background: rgba(86, 115, 240, .18); border: 1px solid rgba(86, 115, 240, .28); }
.version-input { width: 116px; margin-right: 8px; padding: 7px 9px; border: 1px solid var(--line); border-radius: 7px; }
.empty-agents { min-height: 300px; flex-direction: column; }
.empty-agents h2 { margin: 8px 0 4px; }
.empty-agents p { max-width: 520px; text-align: center; }
</style>
