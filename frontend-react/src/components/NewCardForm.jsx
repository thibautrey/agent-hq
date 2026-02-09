import { useState } from 'react'
import { Button } from './ui/Button'
import { Badge } from './ui/Badge'

const priorities = [
  { label: 'Normal', value: 'normal' },
  { label: 'Haute', value: 'high' },
]

export function NewCardForm({ columns = [], agents = [], onCreate, onClose }) {
  const columnOptions = columns.length ? columns : ['Inbox', 'Assigned', 'Active', 'Review', 'Done', 'Waiting']
  const availableAgents = agents.length ? agents : [{ id: 'jarvis', displayName: 'Jarvis' }]
  const [formState, setFormState] = useState({
    title: '',
    context: '',
    assignee: availableAgents[0]?.id || 'jarvis',
    column: columnOptions[0],
    priority: 'normal',
    due: '',
  })
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [error, setError] = useState('')

  const resetForm = () => {
    setFormState((prev) => ({
      ...prev,
      title: '',
      context: '',
      due: '',
    }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const payload = { ...formState }
      delete payload.due
      payload.timeline = { due: formState.due || null }
      await onCreate(payload)
      setSuccessMessage('Carte ajoutée à la mission queue')
      resetForm()
      setTimeout(() => setSuccessMessage(''), 3000)
      if (onClose) onClose()
    } catch (err) {
      setError(err?.message || 'Impossible de créer la carte')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Créer une tâche</h2>
          <p className="mt-1 text-sm text-slate-500">Ajoute une carte au board avec un contexte prêt pour Jarvis.</p>
        </div>
        <Badge variant="accent">Rapide</Badge>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-sm text-slate-500">
          Titre
          <input
            value={formState.title}
            onChange={(event) => setFormState({ ...formState, title: event.target.value })}
            required
            placeholder="Ex. Audit directories SEO"
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-500">
          Assigné à
          <select
            value={formState.assignee}
            onChange={(event) => setFormState({ ...formState, assignee: event.target.value })}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            {availableAgents.map((agent) => (
              <option key={agent.id} value={agent.id}>
                {agent.displayName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="flex flex-col gap-1 text-sm text-slate-500">
        Contexte
        <textarea
          value={formState.context}
          onChange={(event) => setFormState({ ...formState, context: event.target.value })}
          rows={3}
          required
          placeholder="Ce que Jarvis doit savoir pour démarrer"
          className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
        />
      </label>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="flex flex-col gap-1 text-sm text-slate-500">
          Colonne
          <select
            value={formState.column}
            onChange={(event) => setFormState({ ...formState, column: event.target.value })}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            {columnOptions.map((column) => (
              <option key={column} value={column}>
                {column}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-sm text-slate-500">
          Priorité
          <select
            value={formState.priority}
            onChange={(event) => setFormState({ ...formState, priority: event.target.value })}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
          >
            {priorities.map((priority) => (
              <option key={priority.value} value={priority.value}>
                {priority.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex flex-col gap-1 text-sm text-slate-500">
          Date prévue
          <input
            type="date"
            value={formState.due}
            onChange={(event) => setFormState({ ...formState, due: event.target.value })}
            className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
          />
        </div>
      </div>

      {error && <p className="text-sm text-rose-600">{error}</p>}
      {successMessage && <p className="text-sm text-emerald-600">{successMessage}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="submit" variant="primary" size="md" disabled={loading}>
          {loading ? 'Ajout en cours…' : 'Ajouter à la mission'}
        </Button>
        {onClose && (
          <Button type="button" variant="ghost" size="md" onClick={onClose}>
            Annuler
          </Button>
        )}
      </div>
    </form>
  )
}
