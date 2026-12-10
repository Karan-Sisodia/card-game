import { elements } from '../../../shared/cards.mjs'

export function CardArt({ card }) {
  return <div className={'card-art ' + card.type} data-creature={card.id} aria-hidden="true">
    <span>{elements[card.type].symbol}</span>
  </div>
}

export default function Card({ card, selected, disabled, onSelect }) {
  const element = elements[card.type]
  return <button className={'card ' + card.type} aria-pressed={!!selected} disabled={disabled} onClick={onSelect}>
    <CardArt card={card} />
    <span className="card-type">{element.symbol} {element.name}</span>
    <span className="card-title">{card.name}<span className="pick">{selected || '+'}</span></span>
    <span className="card-stats"><span>{card.hp} HP</span><span>{card.power} ATK</span></span>
    <span className="card-skill">{card.skill}</span>
    <span className="card-detail">{card.detail}</span>
  </button>
}
