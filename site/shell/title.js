// Owns the placeholder title screen: the Play button (opens ?explore=1) and the proof line from content/stats.json ([data-testid=proof]).
export async function mountTitle(doc) {
  const play = doc.querySelector('[data-testid="play"]');
  if (play) {
    play.disabled = false;
    play.addEventListener('click', () => {
      doc.defaultView.location.search = '?explore=1';
    });
  }
  const proof = doc.querySelector('[data-testid="proof"]');
  if (!proof) {
    return;
  }
  try {
    const response = await fetch('./content/stats.json');
    if (!response.ok) {
      throw new Error('stats unavailable');
    }
    const s = await response.json();
    proof.textContent = s.modules + ' modules · ' + s.tests + ' test files · ' + s.cases + ' cases · ' +
      s.cycles + ' import cycles · generated ' + s.generated;
  } catch {
    proof.textContent = 'Numbers unavailable.';
  }
}
