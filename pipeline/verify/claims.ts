import { factsIn, ordinaryWordsIn, unsupportedFacts } from './facts';
import { comparable, contains } from './text';

export type Claim = { id: string; sourceId: string; text: string; evidence: string };
export type Document = { text: string; publishedAt: string | null };
export type Documents = Map<string, Document>;

const sameSubjectShare = 0.6;

export function checkClaims(claims: Claim[], documents: Documents): string[] {
  const ordinaryWords = ordinaryWordsIn([...documents.values()].map((document) => document.text));
  return claims.flatMap((claim) => {
    const document = documents.get(claim.sourceId);
    if (!document) return [`Claim ${claim.id}: ${claim.sourceId} was not fetched`];
    if (!contains(document.text, claim.evidence)) return [`Claim ${claim.id}: its evidence is not in ${claim.sourceId}`];
    return unsupportedFacts(claim.text, document.text, ordinaryWords).map((fact) => `Claim ${claim.id}: “${fact}” is not in its evidence or source`);
  });
}

const subjectWords = (text: string): Set<string> => new Set(comparable(text).match(/\p{L}{4,}/gu)?.map((word) => word.replace(/s$/, '')));

function isSameSubject(a: string, b: string): boolean {
  const [first, second] = [subjectWords(a), subjectWords(b)];
  const shared = [...first].filter((word) => second.has(word)).length;
  return shared / Math.min(first.size, second.size) >= sameSubjectShare;
}

const figuresIn = (text: string): number[] => factsIn(text.replace(/\bone\b/gi, '1')).numbers;

export function findOutdated(claims: Claim[], documents: Documents): string[] {
  const dated = claims.map((claim) => ({ claim, date: documents.get(claim.sourceId)?.publishedAt, figures: figuresIn(claim.text) }));
  return dated.flatMap(({ claim, date, figures }) => {
    const newer = dated.find(
      (other) =>
        date && other.date && other.date > date &&
        figures.length > 0 && other.figures.length > 0 &&
        !figures.some((figure) => other.figures.includes(figure)) &&
        isSameSubject(claim.text, other.claim.text),
    );
    return newer ? [`Claim ${claim.id} may be outdated: ${newer.claim.id} is newer and gives another figure`] : [];
  });
}
