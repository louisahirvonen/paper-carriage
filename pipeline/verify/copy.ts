import { plainText } from '../../schema/richText';
import type { Claim } from './claims';
import { type OrdinaryWords, unsupportedFacts } from './facts';

export const checkCopy = (copy: string, claims: Pick<Claim, 'text' | 'evidence'>[], ordinaryWords?: OrdinaryWords): string[] =>
  unsupportedFacts(plainText(copy), claims.map((claim) => `${claim.text}\n${claim.evidence}`).join('\n'), ordinaryWords).map(
    (fact) => `“${fact}” is not in the linked claims`,
  );
