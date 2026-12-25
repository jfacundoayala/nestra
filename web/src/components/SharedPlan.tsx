import { asOne, type Placed, type Size } from '../layout/pack'
import { SheetPlan, usePlanText } from './SheetPlan'

/**
 * A plan that two people share. Each one has one place and one colour, whatever number of pieces they take:
 * `first` are the pieces of the one it calls `word`, and the other place says the letters of its pieces.
 */
export function SharedPlan({ placed, first, word, labels, looks, ...rest }: {
  placed: Placed[]; first: number[]; word: string; labels: string[]; looks: [first: string, other: string]
  sheet: Size; material: string; tall?: number
}) {
  const words = usePlanText()
  const nameOf = (piece: Placed) => (first.includes(placed.indexOf(piece)) ? word : labels[placed.indexOf(piece)])
  const theirs = placed.filter((_, index) => first.includes(index))
  const others = placed.filter((_, index) => !first.includes(index))
  const [taken, open] = [asOne(theirs, others), asOne(others, theirs)]
  return (
    <SheetPlan
      {...rest} placed={[...taken, ...open]}
      // Drawn place by place, and said piece by piece.
      says={words('sheet', rest.sheet, placed, nameOf)}
      label={(place) => (taken.includes(place) ? word : open.length > 1 ? nameOf(others[open.indexOf(place)]!) : others.map(nameOf).join(' + '))}
      className={(place) => looks[taken.includes(place) ? 0 : 1]}
    />
  )
}
