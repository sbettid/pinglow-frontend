<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { enqueueAgentUpdate, getAgents, type AgentStatus } from '@/api/pinglow'

const props = defineProps<{ canOperate: boolean }>()
const agents = ref<AgentStatus[]>([])
const loading = ref(true)
const error = ref('')
const targetVersion = ref<Record<string, string>>({})
const updating = ref(new Set<string>())
let timer: number | undefined

const sortedAgents = computed(() => [...agents.value].sort((a, b) => a.agentId.localeCompare(b.agentId)))

async function load() {
  try {
    agents.value = await getAgents()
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
    error.value = ''
  } catch {
    error.value = `Could not queue update for ${agent.agentId}.`
  } finally {
    updating.value.delete(agent.binding)
  }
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
      <span class="faint">{{ agents.length }} connected</span>
      <span class="spacer" />
      <button class="btn ghost" :disabled="loading" @click="load">
        <v-icon icon="mdi-refresh" size="16" /> Refresh
      </button>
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
            <div class="name">{{ agent.agentId }}</div>
            <div class="faint mono">{{ agent.binding }}</div>
          </td>
          <td>{{ agent.version }}</td>
          <td><span v-for="target in agent.targets" :key="target" class="target">{{ target }}</span></td>
          <td>
            <span v-if="agent.container" class="faint">Container · cannot self-update</span>
            <span v-else>Linux service</span>
          </td>
          <td>
            <template v-if="!agent.container">
              <input v-model="targetVersion[agent.binding]" class="version-input" placeholder="v0.21.0" aria-label="Target version" />
              <button class="btn primary" :disabled="!props.canOperate || !targetVersion[agent.binding] || updating.has(agent.binding)" @click="update(agent)">
                {{ updating.has(agent.binding) ? 'Queued…' : 'Upgrade' }}
              </button>
            </template>
            <span v-else class="faint">Managed by its container platform</span>
          </td>
        </tr>
      </tbody>
    </table>
  </section>
</template>

<style scoped>
.agents-card { min-height: 240px; }
.agents { width: 100%; border-collapse: collapse; }
.agents th, .agents td { padding: 14px 18px; text-align: left; border-bottom: 1px solid var(--line); }
.agents th { color: var(--muted); font-size: 12px; text-transform: uppercase; }
.agents .name { font-weight: 650; }
.mono { font-family: monospace; font-size: 12px; }
.target { display: inline-block; margin: 2px 4px 2px 0; padding: 3px 7px; border-radius: 999px; background: #eef2ff; }
.version-input { width: 116px; margin-right: 8px; padding: 7px 9px; border: 1px solid var(--line); border-radius: 7px; }
.empty-agents { min-height: 300px; flex-direction: column; }
.empty-agents h2 { margin: 8px 0 4px; }
.empty-agents p { max-width: 520px; text-align: center; }
</style>
