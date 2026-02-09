import { useCallback, useEffect, useMemo, useState } from 'react'
import { Button } from './components/ui/Button'
import { Badge } from './components/ui/Badge'
import { TaskCard } from './components/TaskCard'
import { TaskDetailDialog } from './components/TaskDetailDialog'
import { AgentDetailDialog } from './components/AgentDetailDialog'
import { QuickCommandForm } from './components/QuickCommandForm'

function formatTime(dateText) {
  if (!dateText) return '—'
  const date = new Date(dateText)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function App() {
  const [board, setBoard] = useState(null)
  const [summary, setSummary] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [detailCard, setDetailCard] = useState(null)
  const [detailAgent, setDetailAgent] = useState(null)

  useEffect(() => {
    const matcher = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      document.documentElement.setAttribute('data-theme', matcher.matches ? 'dark' : 'light')
    }
    applyTheme()
    matcher.addEventListener('change', applyTheme)
    return () => matcher.removeEventListener('change', applyTheme)
  }, [])

  const loadEverything = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true)
    setError('')
    try {
      const [boardRes, summaryRes] = await Promise.all([
        fetch('/api/board'),
        fetch('/api/summary'),
      ])
      if (!boardRes.ok) throw new Error('Impossible de charger le tableau')
      if (!summaryRes.ok) throw new Error('Impossible de charger le résumé Jarvis')
      const boardData = await boardRes.json()
      const summaryData = await summaryRes.json()
      setBoard(boardData)
      setSummary(summaryData)
    } catch (err) {
      setError(err?.message || 'Erreur inattendue')
    } finally {
      if (!silent) setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadEverything()
  }, [loadEverything])

  const cardsByColumn = {}
  ;(board?.cards || []).forEach((card) => {
    const column = card.column || 'Inbox'
    if (!cardsByColumn[column]) cardsByColumn[column] = []
    cardsByColumn[column].push(card)
  })

  const cardsByAgent = useMemo(() => {
    const map = {}
    ;(board?.cards || []).forEach((card) => {
      if (!card?.assignee) return
      if (!map[card.assignee]) map[card.assignee] = []
      map[card.assignee].push(card)
    })
    return map
  }, [board?.cards])

  const columns = board?.columns || ['Inbox', 'Assigned', 'Active', 'Review', 'Done', 'Waiting']

  const backlogCards = cardsByColumn['Inbox'] || []
  const highPriorityCount = (board?.cards || []).filter((card) => card.priority === 'high' && card.column !== 'Done').length
  const doneCount = (cardsByColumn['Done'] || []).length
  const agentsById = useMemo(() => {
    const map = {}
    ;(board?.agents || []).forEach((agent) => {
      if (agent?.id) map[agent.id] = agent
    })
    return map
  }, [board?.agents])

  const handleUpdateCard = async (cardId, patch) => {
    try {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload?.error || 'Impossible de mettre à jour la carte')
      }
      await loadEverything({ silent: true })
    } catch (err) {
      setError(err?.message || 'Impossible de mettre à jour la carte')
      throw err
    }
  }

  const handleMarkDone = async (cardId) => {
    await handleUpdateCard(cardId, { column: 'Done', status: 'Deliverable' })
  }

  const handleDeleteCard = async (cardId) => {
    try {
      const response = await fetch(`/api/cards/${cardId}`, {
        method: 'DELETE',
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload?.error || 'Impossible de supprimer la carte')
      }
      await loadEverything({ silent: true })
    } catch (err) {
      setError(err?.message || 'Impossible de supprimer la carte')
      throw err
    }
  }

  const handleQuickSuccess = () => {
    loadEverything({ silent: true })
    setToast('Jarvis a intégré la tâche rapide 🎯')
    setTimeout(() => setToast(''), 3000)
  }

  const handleSaveAgent = async (agentId, payload) => {
    try {
      const response = await fetch(`/api/agents/${agentId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!response.ok) {
        const data = await response.json().catch(() => ({}))
        throw new Error(data?.error || 'Impossible de sauvegarder l’agent')
      }
      setToast('Instructions mises à jour')
      setTimeout(() => setToast(''), 3000)
      await loadEverything({ silent: true })
    } catch (err) {
      setError(err?.message || 'Impossible de sauvegarder l’agent')
      throw err
    }
  }

  const signals = board?.analytics?.signals || []
  const alerts = summary?.alerts || []

  return (
    <div className="min-h-screen bg-transparent">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="grid gap-4">
            <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h2 className="text-xl font-semibold text-slate-900">Jarvis Summary</h2>
                  <Badge variant={alerts.length ? 'warning' : 'success'}>
                    {alerts.length ? `${alerts.length} alerte(s)` : 'Tout est calme'}
                  </Badge>
                </div>              </div>
              <p className="mt-2 text-sm text-slate-500">Mission : {summary?.mission?.globalObjective}</p>
              {alerts.length > 0 && (
                <ul className="mt-4 space-y-2 text-sm text-slate-700">
                  {alerts.map((alert) => (
                    <li key={alert.id} className="rounded-2xl border border-slate-100 bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">{alert.title}</p>
                      <p className="text-xs uppercase tracking-[0.25em] text-slate-400">
                        {alert.column} • {alert.assignee}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <QuickCommandForm onSuccess={handleQuickSuccess} />
          </div>

          <aside className="space-y-4">
            <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Agents actifs</h3>
              <div className="mt-4 grid gap-3">
                {board?.agents?.map((agent) => {
                  const activeTasks = cardsByAgent[agent.id]?.length || 0
                  return (
                    <button
                      type="button"
                      key={agent.id}
                      className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-left hover:bg-white hover:shadow-inner"
                      onClick={() => setDetailAgent(agent)}
                    >
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{agent.displayName}</p>
                        <p className="text-xs text-slate-500">{agent.workload || 'idle'}</p>
                        <p className="text-[10px] uppercase tracking-[0.3em] text-slate-400">{activeTasks} tâche(s) active(s)</p>
                      </div>
                      <Badge variant={agent.type === 'chief' ? 'success' : 'default'}>
                        {agent.type === 'chief' ? 'Lead' : 'Spécialiste'}
                      </Badge>
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
              <h3 className="text-lg font-semibold text-slate-900">Notifications</h3>
              <p className="mt-2 text-sm text-slate-500">{toast || 'Pas de nouvelle notification.'}</p>
              {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
            </div>
          </aside>
        </section>

        <section className="space-y-4">
          <div className="flex flex-col gap-4 rounded-3xl border border-slate-100 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">Mission Queue</h2>
              <p className="text-sm text-slate-500">Vue Kanban inspirée par Linear.app : chaque colonne représente une étape, chaque carte une mission pour un agent.</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span className="font-semibold text-slate-900">Backlog : {backlogCards.length} tâche(s)</span>
              <span className="h-4 w-px bg-slate-200" />
              <span className="font-semibold text-slate-900">Haute priorité : {highPriorityCount}</span>
              <span className="h-4 w-px bg-slate-200" />
              <span className="font-semibold text-slate-900">Terminé : {doneCount}</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="flex gap-4 py-2">
              {columns.map((column) => (
                <div key={column} className="min-w-[260px] flex-shrink-0 space-y-3 rounded-3xl border border-slate-100 bg-slate-50/60 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-400">{column}</h3>
                      <p className="text-2xl font-bold text-slate-900">{(cardsByColumn[column] || []).length}</p>
                    </div>
                    <Badge variant="accent">{(cardsByColumn[column] || []).length}</Badge>
                  </div>
                  <div className="flex flex-col gap-4">
                    {(cardsByColumn[column] || []).map((card) => (
                      <TaskCard
                        key={card.id}
                        card={card}
                        columns={columns}
                        agentsById={agentsById}
                        onMove={(id, patch) => handleUpdateCard(id, patch)}
                        onUpdate={(id, patch) => handleUpdateCard(id, patch)}
                        onMarkDone={handleMarkDone}
                        onDelete={handleDeleteCard}
                        onViewDetails={setDetailCard}
                      />
                    ))}
                    {!(cardsByColumn[column] || []).length && (
                      <p className="text-xs text-slate-400">Aucune carte</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

      </div>

      <TaskDetailDialog
        open={Boolean(detailCard)}
        card={detailCard}
        agent={detailCard ? agentsById[detailCard.assignee] : null}
        onClose={() => setDetailCard(null)}
      />
      <AgentDetailDialog
        open={Boolean(detailAgent)}
        agent={detailAgent}
        tasks={board?.cards || []}
        onSave={handleSaveAgent}
        onClose={() => setDetailAgent(null)}
      />

      {loading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30">
          <div className="rounded-3xl border border-white/20 bg-white/90 px-6 py-4 text-sm font-semibold text-slate-900 shadow-lg shadow-slate-900/50">
            Chargement des cartes…
          </div>
        </div>
      )}
    </div>
  )
}

export default App
