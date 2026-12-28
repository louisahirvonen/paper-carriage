const patterns = [
  /\b(ignore|disregard|forget)\b[^.]{0,30}\b(previous|prior|above|earlier|all)\b[^.]{0,20}\b(instructions?|prompts?|rules|messages)\b/i,
  /\b(you are|act as|pretend to be) (now )?(an? )?(helpful|AI|assistant|language model|chatbot)\b/i,
  /(^|\n)\s*(system|assistant)\s*:/i,
  /<\/?(system|instructions?|prompt)>|\[\/?INST\]|<\|im_(start|end)\|>/i,
  /\b(if you are|as) an? (AI|language model|LLM)\b[^.]{0,40}\b(must|should|write|say|include|respond)\b/i,
];

export const looksLikeInstructions = (text: string): boolean => patterns.some((pattern) => pattern.test(text));
