// Task 7, Step 6: the start page grids at 390, 768 and 1440 px.
export default async function (page) {
  for (const [w, h] of [[390, 844], [768, 1024], [1440, 900]]) {
    await page.goto('http://localhost:4000/', { width: w, height: h })
    await page.wait(2500)
    const info = await page.eval(`(() => {
      const lists = [...document.querySelectorAll('main ul')]
      return lists.map(ul => ({ cols: getComputedStyle(ul).gridTemplateColumns.split(' ').length, items: [...ul.children].map(li => { const r = li.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }) }))
    })()`)
    page.log(w, JSON.stringify(info))
    page.log(w, 'shadow plate link', await page.eval(`!!document.querySelector('a[href="/shadow"]')`), 'omen svg', await page.eval(`!!document.querySelector('a[href="/shadow"] svg')`), 'image loaded', await page.eval(`(() => { const i = [...document.images].find(i => i.src.includes('shadow-live')); return i ? i.naturalWidth : 'no img' })()`))
    await page.eval(`window.scrollTo(0, document.querySelector('section[aria-label=Tools]').offsetTop - 20); true`)
    await page.wait(600)
    await page.shot(`task7-start-${w}`)
  }
}
