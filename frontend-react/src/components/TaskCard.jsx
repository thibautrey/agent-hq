import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { cn } from '@/lib/utils'
import { useMemo, useState } from 'react'
import { Dialog } from './ui/Dialog'

function toDateInputValue(iso) {
  if (!iso || typeof iso !== 'string') return ''
  // ISO -> YYYY-MM-DD
  return iso.slice(0, 10)
}

function normalizeLinesToArray(value) {
  if (!value) return []
  if (Array.isArray(value)) return value.filter((x) => typeof x === 'string' && x.trim()).map((x) => x.trim())
  if (typeof value !== 'string') return []
  return value
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean)
}

function draftFromCard(card) {
  return {
    title: card.title || '',
    context: card.context || '',
    assignee: card.assignee || '',
    column: card.column || 'Inbox',
    priority: card.priority || 'normal',
    status: card.status || '',
    due: toDateInputValue(card.timeline?.due),
    tags: (card.tags || []).join(', '),
    notes: (card.notes || []).join('\n'),
    deliverables: (card.deliverables || []).join('\n'),
  }
}

export function TaskCard({
  card,
  columns,
  agentsById,
  nowTick,
  onUpdate,
  onDelete,
  onDuplicate,
  onMarkDone,
  onViewDetails,
}) {
  const priorityVariant = card.priority === 'high' ? 'danger' : card.priority === 'normal' ? 'accent' : 'default'
  const priorityBar = card.priority === 'high'
    ? 'border-l-4 border-l-rose-500'
    : card.priority === 'normal'
      ? 'border-l-4 border-l-sky-500'
      : 'border-l-4 border-l-slate-200'

  const statusLabel = card.status || 'Task'

  const assigneeLabel = useMemo(() => {
    const byId = agentsById?.[card.assignee]?.displayName
    return byId || card.assignee || '—'
  }, [agentsById, card.assignee])

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(() => draftFromCard(card))
  const [confirmDelete, setConfirmDelete] = useState(false)

  const dueLabel = useMemo(() => {
    const dueIso = card.timeline?.due
    if (!dueIso) return ''
    const d = new Date(dueIso)
    if (Number.isNaN(d.getTime())) return ''
    return d.toLocaleDateString('fr-FR')
  }, [card.timeline?.due])

  const stale = useMemo(() => {
    const updatedIso = card.timeline?.updated
    if (!updatedIso) return false
    const updated = new Date(updatedIso)
    if (Number.isNaN(updated.getTime())) return false
    const days = ((nowTick || 0) - updated.getTime()) / (1000 * 60 * 60 * 24)
    return days >= 7
  }, [card.timeline?.updated, nowTick])

  const handleCardClick = (event) => {
    if (!onViewDetails) return
    const target = event.target
    if (target?.closest && target.closest('button, select, textarea, input')) return
    onViewDetails(card)
  }

  const handleSave = async () => {
    const tags = draft.tags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)

    const patch = {
      title: draft.title,
      context: draft.context,
      assignee: draft.assignee,
      column: draft.column,
      priority: draft.priority,
      status: draft.status,
      tags,
      notes: normalizeLinesToArray(draft.notes),
      deliverables: normalizeLinesToArray(draft.deliverables),
      timeline: { due: draft.due || null },
    }
    await onUpdate(card.id, patch)
    setEditing(false)
  }

  return (
    <article
      className={cn(
        'group animate-card flex flex-col gap-3 rounded-2xl border border-slate-200/70 bg-slate-50/70 p-4 shadow-sm transition hover:bg-white hover:shadow-md',
        priorityBar,
      )}
      role={onViewDetails ? 'button' : undefined}
      tabIndex={onViewDetails ? 0 : undefined}
      onClick={handleCardClick}
      onKeyDown={(event) => {
        if (!onViewDetails) return
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          handleCardClick(event)
        }
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[15px] font-semibold text-slate-900">{card.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-slate-600">{card.context}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Badge variant={priorityVariant}>{card.priority?.toUpperCase() || 'NORMAL'}</Badge>
          {dueLabel && <Badge variant="warning">Due {dueLabel}</Badge>}
          {stale && <Badge variant="danger">Stale</Badge>}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={card.column === 'Done' ? 'success' : 'default'}>{statusLabel}</Badge>
        <Badge variant="accent">{card.column}</Badge>
      </div>

      {card.notes && card.notes.length > 0 && (
        <div className="space-y-1 text-xs text-slate-500">
          {card.notes.map((note) => (
            <p key={note} className="truncate">
              • {note}
            </p>
          ))}
        </div>
      )}
      {card.deliverables && card.deliverables.length > 0 && (
        <div className="space-y-1 text-sm text-slate-600">
          <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Livrables</p>
          <ul className="ml-2 list-disc">
            {card.deliverables.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] uppercase tracking-[0.2em] text-slate-400">Assigné à</p>
          <p className="text-sm font-medium text-slate-800">{assigneeLabel}</p>
          <p className="text-[11px] text-slate-400">
            Mis à jour le {card.timeline?.updated ? new Date(card.timeline.updated).toLocaleString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : '—'}
          </p>
        </div>
        <div className="flex flex-col gap-2 md:flex-row">
          <select
            value={card.column}
            onChange={(event) => onUpdate(card.id, { column: event.target.value })}
            className={cn(
              'rounded-xl border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wide text-slate-900 transition',
              card.column === 'Done' ? 'text-emerald-600' : 'text-slate-900',
            )}
          >
            {columns.map((column) => (
              <option key={column} value={column}>
                {column}
              </option>
            ))}
          </select>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onMarkDone(card.id)}
          >
            Marquer comme livré
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDraft(draftFromCard(card))
              setEditing(true)
            }}
          >
            Editer
          </Button>
        </div>
      </div>

      <Dialog
        open={editing}
        onClose={() => setEditing(false)}
        title="Editer la tâche"
        className="max-w-3xl"
      >
        <div className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Titre
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Assigné à
              <select
                value={draft.assignee}
                onChange={(e) => setDraft({ ...draft, assignee: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              >
                <option value="">—</option>
                {Object.values(agentsById || {}).map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.displayName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
            Contexte
            <textarea
              value={draft.context}
              onChange={(e) => setDraft({ ...draft, context: e.target.value })}
              rows={3}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </label>

          <div className="grid gap-3 md:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Colonne
              <select
                value={draft.column}
                onChange={(e) => setDraft({ ...draft, column: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              >
                {columns.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Priorité
              <select
                value={draft.priority}
                onChange={(e) => setDraft({ ...draft, priority: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Status
              <input
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Due
              <input
                type="date"
                value={draft.due}
                onChange={(e) => setDraft({ ...draft, due: e.target.value })}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
            Tags (comma)
            <input
              value={draft.tags}
              onChange={(e) => setDraft({ ...draft, tags: e.target.value })}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
            />
          </label>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Notes (1 par ligne)
              <textarea
                value={draft.notes}
                onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
                rows={5}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold uppercase tracking-[0.25em] text-slate-500">
              Livrables (1 par ligne)
              <textarea
                value={draft.deliverables}
                onChange={(e) => setDraft({ ...draft, deliverables: e.target.value })}
                rows={5}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-500"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={async () => {
                  await handleSave()
                  setEditing(false)
                }}
              >
                Sauvegarder
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                Annuler
              </Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => onDuplicate(card)}>
                Dupliquer
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} className="text-rose-700">
                Supprimer
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Confirmer la suppression"
        className="max-w-lg"
      >
        <p className="text-sm text-slate-600">
          Supprimer définitivement cette carte ?
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
            Annuler
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="bg-rose-600 hover:bg-rose-700"
            onClick={async () => {
              await onDelete(card.id)
              setConfirmDelete(false)
              setEditing(false)
            }}
          >
            Supprimer
          </Button>
        </div>
      </Dialog>
    </article>
  )
}
