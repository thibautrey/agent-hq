import { Badge } from './ui/Badge'
import { Button } from './ui/Button'
import { Dialog } from './ui/Dialog'

function formatDate(iso) {
  if (!iso) return '—'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })
}

function buildConversation(card, agentName) {
  const pieces = []
  if (card.context) {
    pieces.push({ speaker: agentName || 'Agent', role: 'Contexte', text: card.context })
  }
  (card.notes || []).slice(0, 2).forEach((note, index) => {
    pieces.push({ speaker: agentName || 'Agent', role: `Note ${index + 1}`, text: note })
  })
  const deliverables = (card.deliverables || []).filter(Boolean)
  if (deliverables.length) {
    pieces.push({ speaker: 'Jarvis', role: 'Coordination', text: `Livrables en cours : ${deliverables.join(' • ')}` })
  } else {
    pieces.push({ speaker: 'Jarvis', role: 'Coordination', text: 'Jarvis supervise et reste en écoute.' })
  }
  return pieces
}

export function TaskDetailDialog({ card, agent, open, onClose }) {
  if (!card) return null
  const agentName = agent?.displayName || agent?.id || 'Agent'
  const conversation = buildConversation(card, agentName)
  const interlocutors = [agentName, 'Jarvis', ...(agent?.attention || [])].filter(Boolean)

  return (
    <Dialog open={open} onClose={onClose} title={`Détails : ${card.title}`} className="max-w-3xl">
      <div className="space-y-5 text-slate-700">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Statut & priorité</p>
            <h3 className="text-lg font-semibold text-slate-900">{card.status || 'En cours'}</h3>
            <p className="text-sm text-slate-500">Colonne : {card.column || 'Inbox'}</p>
            <Badge variant={card.priority === 'high' ? 'danger' : card.priority === 'normal' ? 'accent' : 'default'}>
              {card.priority?.toUpperCase() || 'NORMAL'}
            </Badge>
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Agent principal</p>
            <p className="text-lg font-semibold text-slate-900">{agentName}</p>
            <p className="text-sm text-slate-500">{agent?.workload || 'en attente'}</p>
            <p className="text-xs text-slate-400">Dernière mise à jour : {formatDate(card.timeline?.updated)}</p>
          </div>
        </div>

        <section className="rounded-2xl border border-slate-100 bg-slate-50/80 p-4">
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Ce que l’agent fait</p>
          <p className="mt-2 text-sm text-slate-700">
            {card.context || 'Aucun contexte fourni, Jarvis vérifie les livrables associés.'}
          </p>
          {card.deliverables?.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-slate-600">
              {card.deliverables.map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-600" />
                  {item}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <p className="text-xs uppercase tracking-[0.3em] text-slate-400">Interlocuteurs & communications</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {interlocutors.map((name) => (
              <Badge key={name} variant={name === 'Jarvis' ? 'success' : 'default'}>
                {name}
              </Badge>
            ))}
          </div>
          <div className="mt-3 space-y-3 rounded-2xl border border-dashed border-slate-200 bg-white p-4">
            {conversation.map((line, index) => (
              <div key={`${line.speaker}-${index}`} className="space-y-1">
                <p className="text-xs uppercase tracking-[0.3em] text-slate-400">{line.role}</p>
                <p className="text-sm font-semibold text-slate-900">{line.speaker}</p>
                <p className="text-sm text-slate-600">{line.text}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">Créée le {formatDate(card.timeline?.created)}</div>
          <Button variant="ghost" size="sm" onClick={onClose}>Fermer</Button>
        </div>
      </div>
    </Dialog>
  )
}
