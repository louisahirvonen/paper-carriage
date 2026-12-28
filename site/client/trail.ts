import { startCards } from './cards';
import { startDeck } from './deck';
import { startProfile } from './profile';
import { startQuestions } from './questions';
import { startSidePanel } from './sidePanel';

const deck = startDeck();
startCards(deck.trailId);
startQuestions(deck.trailId);
startSidePanel(deck.trailId);
startProfile(deck);
