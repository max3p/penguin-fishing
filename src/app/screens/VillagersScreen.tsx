import { COSMETICS } from '../../game/config/cosmetics'
import { MATERIAL_IDS, MATERIALS } from '../../game/config/materials'
import { getQuest, type QuestReward } from '../../game/config/quests'
import { useAppDispatch, useAppSelector } from '../../state/hooks'
import { claimQuest } from '../../state/playerSlice'
import { selectQuests } from '../../state/selectors'
import { IconCheck } from '../components/icons'
import { ScreenHeader } from '../components/ScreenHeader'
import { formatGold } from '../format'

const describeReward = ({ gold, materials = {}, cosmetic }: QuestReward): string =>
  [
    ...(gold ? [formatGold(gold)] : []),
    ...MATERIAL_IDS.filter((id) => materials[id]).map((id) => `${MATERIALS[id].name} ×${materials[id]}`),
    ...(cosmetic ? [COSMETICS[cosmetic].name] : []),
  ].join(', ')

export function VillagersScreen() {
  const dispatch = useAppDispatch()
  const quests = useAppSelector(selectQuests)
  return (
    <section className="screen screen--menu" aria-labelledby="villagers-title">
      <ScreenHeader id="villagers-title" title="Villagers" />
      <ul className="tier-list">
        {quests.map(({ id, progress, status }) => {
          const { title, giver, text, goal, reward } = getQuest(id)
          return (
            <li key={id} className={`list-row plank${status === 'claimed' ? ' list-row--dim' : ''}`}>
              <div>
                <h2>{title}</h2>
                <p className="list-row__note">
                  {giver}: {text}
                </p>
                <p className="list-row__reward">Reward: {describeReward(reward)}</p>
              </div>
              {status === 'ready' ? (
                <button type="button" className="btn btn--primary" onClick={() => dispatch(claimQuest(id))}>
                  Claim
                </button>
              ) : status === 'claimed' ? (
                <span className="badge badge--owned">
                  <IconCheck />
                  Done
                </span>
              ) : (
                <span>
                  {progress} / {goal.count}
                </span>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
