export function guessFromSlider(position: number): number {
  const value = 10 ** (1 + position / 20);
  const step = 10 ** (Math.floor(Math.log10(value) + 1e-9) - 1);
  return Math.round(value / step) * step;
}

export const formatNumber = (value: number): string => value.toLocaleString('en-GB');

export function describeGuess(guess: number, answer: number): string {
  const ratio = guess / answer;
  const opening = `You guessed ${formatNumber(guess)}.`;
  if (ratio > 0.8 && ratio < 1.25) return `${opening} Very close.`;
  if (ratio < 1) {
    return `${opening} The real number is about ${formatNumber(Math.max(2, Math.round(1 / ratio)))} times higher.`;
  }
  const times = ratio < 10 ? ratio.toFixed(1) : formatNumber(Math.round(ratio));
  return `${opening} That’s about ${times} times the real number.`;
}
