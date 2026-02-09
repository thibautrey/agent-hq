import { useState } from 'react'
import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { Dialog } from './ui/Dialog'

export function AgentDetailDialog({ agent, tasks = [], open, onClose, onSave }) {
  if (!agent) return null

  const [draft, setDraft] = useState({
    prompt: agent.prompt || '',
    instructions: agent.instructions || '',
  })
  const activeTasks = tasks.filter((card) => card.assignee === agent.id)

  return (
    <Dialog open={open} onClose={onClose} title={`Agent : ${agent.displayName}`} className="max-w-xl">
      <div className="space-y-4 text-slate-700">
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Type</p>
            <h3 className="text-lg font-semibold text-slate-900">{agent.type || 'Spécialiste'}</h3>
            <p className="text-sm text-slate-500">Statut : {agent.status || 'Disponible'}</p>
            <p className="text-xs text-slate-400">Charge : {agent.workload || '0 tâches actives'}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Compétences</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {(agent.skills || []).map((skill) => (
                <Badge key={skill} variant="accent">
                  {skill}
                </Badge>
              ))}
              {!agent.skills?.length && <span className="text-xs text-slate-400">Aucun skill listé</span>}
            </div>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Messages du jour</p>
          <p className="mt-2 text-sm text-slate-700">
            Jarvis supervise l’agent et assure la cohérence des livrables, les tickets listés ci-dessous lui servent de backlog.
          </p>
        </section>

        <section>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Tâches assignées ({activeTasks.length})</p>
          <div className="mt-3 space-y-3">
            {activeTasks.length === 0 && <p className="text-sm text-slate-400">Aucune tâche active.</p>}
            {activeTasks.map((card) => (
              <div key={card.id} className="rounded-2xl border border-slate-100 bg-white p-3">
                <p className="text-sm font-semibold text-slate-900">{card.title}</p>
                <p className="text-xs text-slate-500">Colonne : {card.column || 'Inbox'} • Priorité {card.priority}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="grid gap-3 md:grid-cols-2">
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Prompt</span>
            <textarea
              rows={2}
              value={draft.prompt}
              onChange={(event) => setDraft({ ...draft, prompt: event.target.value })}
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </label>
          <label className="flex flex-col gap-2">
            <span className="text-xs uppercase tracking-[0.3em] text-slate-400">Instructions</span>
            <textarea
              rows={3}
              value={draft.instructions}
              onChange={(event) => setDraft({ ...draft, instructions: event.target.value })}
              className="rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </label>
        </section>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button variant="ghost" size="sm" onClick={onClose}>
            Fermer
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={async () => {
              await onSave(agent.id, draft)
              setDraft({ prompt: draft.prompt, instructions: draft.instructions })
            }}
          >
            Enregistrer
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
