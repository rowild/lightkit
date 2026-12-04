/**
 * The start page's entrance, added to the layout's GSAP timeline.
 *
 * Every other page fades its panels up one after another. The start page tells a
 * small story instead:
 *
 *   - the name writes itself letter by letter (the layout does that part), and
 *     the lead line starts while it is still writing;
 *   - the three tool plates grow out of the centre of their row, from nothing to
 *     full size, and travel to their places: left first, then right, and last
 *     the middle one, which never leaves the centre;
 *   - the planned plates start hidden behind that row and drop into place one
 *     after another, overshoot a little and wobble to rest.
 *
 * The parts are marked in pages/index.vue with `intro-item` (hidden until the
 * timeline starts, see main.css) and a `data-intro` role. Reduced motion never
 * gets here: the layout shows everything at once.
 */
import type { gsap as Gsap } from 'gsap'

type Timeline = ReturnType<typeof Gsap.timeline>

const centreX = (el: Element) => {
  const r = el.getBoundingClientRect()
  return r.left + r.width / 2
}

/** Plates on the first visual row of the grid, the ones that share its top. */
const firstRow = (items: HTMLElement[]) => {
  const top = Math.min(...items.map((el) => el.getBoundingClientRect().top))
  return items.filter((el) => Math.abs(el.getBoundingClientRect().top - top) < 2)
}

/** Returns false when this page has no start-page parts. */
export function addStartIntro(tl: Timeline): boolean {
  const lead = document.querySelector<HTMLElement>('[data-intro="lead"]')
  const hero = document.querySelector<HTMLElement>('[data-intro="hero"]')
  const toolList = document.querySelector<HTMLElement>('[data-intro="tools"]')
  const tools = [...document.querySelectorAll<HTMLElement>('[data-intro="tool"]')]
  const plannedHeading = document.querySelector<HTMLElement>('[data-intro="planned-heading"]')
  const planned = [...document.querySelectorAll<HTMLElement>('[data-intro="planned"]')]
  if (!toolList || !tools.length) return false

  // The lead line comes in while the name is still writing itself.
  if (lead) tl.from(lead, { duration: 0.9, opacity: 0, y: 16, ease: 'power3.out' }, 0.28)
  if (hero) tl.from(hero, { duration: 1.1, opacity: 0, x: 24, ease: 'power3.out' }, 0.45)

  // The tool plates. Each starts at the centre of the row, at scale 0, and
  // travels out to its own place. With three in a row the order is left,
  // right, middle; on narrower grids it is simply the reading order.
  const row = firstRow(tools)
  const order = row.length === 3 ? [tools[0]!, tools[2]!, tools[1]!, ...tools.slice(3)] : tools
  const centre = centreX(toolList)
  order.forEach((el, i) => {
    tl.from(
      el,
      {
        duration: 1.05,
        scale: 0,
        x: row.includes(el) ? centre - centreX(el) : 0,
        opacity: 0,
        transformOrigin: '50% 50%',
        ease: 'expo.out',
        clearProps: 'transform,opacity'
      },
      0.55 + i * 0.16
    )
  })

  // The planned plates fall from behind the tool row. They start with their
  // top under the row's middle (hidden behind it: the tool section sits on
  // z-10 in pages/index.vue), never more than 260px up, and wobble into place.
  if (plannedHeading) tl.from(plannedHeading, { duration: 0.6, opacity: 0, ease: 'power2.out' }, 1.25)
  if (planned.length) {
    const rowRect = toolList.getBoundingClientRect()
    planned.forEach((el, i) => {
      const lift = Math.min(260, el.getBoundingClientRect().top - (rowRect.top + rowRect.height / 2))
      const at = 1.3 + i * 0.11
      // The wobble is for the movement only; an elastic opacity would flicker.
      tl.from(el, { duration: 1.4, y: -Math.max(0, lift), ease: 'elastic.out(1, 0.55)', clearProps: 'transform' }, at)
      tl.from(el, { duration: 0.2, opacity: 0, ease: 'power1.out', clearProps: 'opacity' }, at)
    })
  }

  return true
}
