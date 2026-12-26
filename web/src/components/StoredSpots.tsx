import { useLanguage } from '../i18n'
import { piecesIn, type KeptSheet, type StoredSpot } from '../purchase/own'
import { network } from '../stellar/network'
import { sizeText } from './Basics'

/** What the contract keeps of each spot of a sheet, as it was read back. */
export function StoredSpots({ own, stored }: { own: KeptSheet; stored: StoredSpot[] }) {
  const { t, amount, percent, english } = useLanguage()
  const usdc = (text: string) => amount(BigInt(text))
  const all = stored.reduce((sum, { weight }) => sum + Number(weight), 0)
  return (
    <>
      <b>{t(network ? 'ownStored' : 'ownStoredSim')}</b>
      {own.id !== undefined && <small>{t('ownPurchase', { id: own.id })}{network?.explorer && <> <a href={`${network.explorer}/contract/${network.nestra}`} target="_blank" rel="noreferrer">{t('seeRules')} ↗</a></>}</small>}
      <ul className="own-spots">
        {stored.map((spot, index) => (
          <li key={index} className={spot.mine ? 'mine' : undefined}>
            <b>{piecesIn(own, index).map((piece) => `${piece.label} · ${sizeText(piece)}`).join(' + ')}</b>
            <span>{t(Number(spot.work) ? 'ownRow' : 'ownRowNoCut', { percent: percent((Number(spot.weight) / all) * 100), area: Number(spot.weight).toLocaleString(english ? 'en-US' : 'es-AR'), work: usdc(spot.work) })}</span>
            <span>{spot.limit === undefined ? t('freeSpot') : t(spot.mine ? 'ownTaken' : 'ownTakenOther', { deposit: usdc(spot.limit) })}</span>
            <small>{t(network ? 'ownExact' : 'ownExactSim', { weight: spot.weight })}</small>
          </li>
        ))}
      </ul>
      <small>{t('ownNotStored')}</small>
    </>
  )
}
