import { useState } from 'react'
import { Button } from './ui/Button'

export function QuickCommandForm({ onSuccess }) {
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!text.trim()) {
      setError('Ajoute une commande pour que Jarvis crée la tâche.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/cards/quick', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      })
      const payload = await response.json()
      if (!response.ok) {
        throw new Error(payload?.error || 'Impossible de créer la tâche rapide')
      }
      setMessage(`Carte générée pour ${payload.assignee || 'Jarvis'} en colonne ${payload.column || 'Inbox'}.`)
      setText('')
      onSuccess && onSuccess()
    } catch (err) {
      setError(err?.message || 'Impossible de créer la tâche rapide')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3 rounded-3xl border border-slate-100 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Brief libre</h2>
      <p className="text-sm text-slate-500">
        Décris en quelques mots ce que tu veux : Jarvis décide du canal, de l’agent et de la priorité.
      </p>
      <textarea
        value={text}
        onChange={(event) => setText(event.target.value)}
        rows={3}
        placeholder="Ex. Installer le carousel témoignages, finir la story Instagram et prévenir le dev"
        className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500"
      />
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {message && <p className="text-sm text-emerald-600">{message}</p>}
      <Button variant="primary" size="md" type="submit" disabled={loading}>
        {loading ? 'Jarvis réfléchit…' : 'Lancer Jarvis'}
      </Button>
    </form>
  )
}
