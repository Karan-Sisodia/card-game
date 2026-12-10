import Card from '../components/Card.jsx'
import { cards, cardById } from '../../../shared/cards.mjs'

export default function Home({ selection, setSelection, onSubmit, action, busy }) {
  function toggle(id) {
    setSelection((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id])
  }

  return <div className="builder">
    <section aria-labelledby="roster-title">
      <div className="section-heading">
        <div><h2 id="roster-title">Choose your cards</h2><p>Your first pick leads the fight.</p></div>
        <div className="matchups" aria-label="Ember beats Grove, Grove beats Tide, Tide beats Ember">
          <span className="ember">Ember</span><span>›</span><span className="grove">Grove</span><span>›</span><span className="tide">Tide</span><span>›</span><span className="ember">Ember</span>
        </div>
      </div>
      <div className="card-grid">
        {cards.map((card) => {
          const index = selection.indexOf(card.id)
          return <Card key={card.id} card={card} selected={index + 1}
            disabled={index === -1 && selection.length === 3} onSelect={() => toggle(card.id)} />
        })}
      </div>
    </section>
    <aside className="squad panel">
      <div className="section-heading"><h2>Your team</h2><strong className="counter">{selection.length} / 3</strong></div>
      <div className="slots">
        {Array.from({ length: 3 }, (_, index) => {
          const card = cardById(selection[index])
          return <div className={'slot ' + (card?.type || '')} key={index}>
            <span className="slot-index">{index + 1}</span>
            <span><strong>{card?.name || 'Empty slot'}</strong><small>{index === 0 ? 'Lead card' : 'Reserve'}</small></span>
            {card && <button className="remove" onClick={() => toggle(card.id)} aria-label={'Remove ' + card.name}>×</button>}
          </div>
        })}
      </div>
      <button className="primary full" disabled={selection.length !== 3 || busy} onClick={onSubmit}>{action} <span aria-hidden="true">↗</span></button>
      <p className="squad-note">{action === 'Create friend duel' ? 'Create a private link to share with a friend.' : 'Your cards are revealed when both teams lock in.'}</p>
    </aside>
  </div>
}
