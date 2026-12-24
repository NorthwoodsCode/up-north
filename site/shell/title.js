// Owns the placeholder title screen's proof line: reads content/stats.json and writes the counts into [data-testid=proof].
export async function mountTitle(doc) {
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
