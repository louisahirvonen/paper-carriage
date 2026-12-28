const example = {
  claims: [
    'Hugging Face had more than 17,000 logged events and asked leading commercial models to help read them. They refused.',
    'The attacking agents ran in an OpenAI test with the models’ usual refusals reduced.',
    'Anthropic’s models were among those that declined.',
    'Hugging Face switched to GLM‑5.2, a downloadable model from the Beijing company Z.ai, on its own servers, which kept stolen credentials in the logs from leaving.',
  ],
  cards: [
    {
      heading: 'The defenders’ AI said no',
      body: ['In July, Hugging Face had more than 17,000 logged events from a break-in and wanted AI to help read them. It started with the leading commercial models.', 'They refused.'],
    },
    {
      heading: 'Same incident, different rules',
      body: [
        'The attackers were AI agents in an OpenAI test, with the models’ usual refusals reduced.',
        'The defenders were a security team submitting real attack code to commercial models. Anthropic’s models were among those that declined.',
      ],
    },
    {
      heading: 'A model on its own servers',
      body: ['So Hugging Face switched to GLM‑5.2, a model from the Beijing company Z.ai that anyone can download, and ran it on its own servers. That also kept the stolen credentials in the logs from leaving the building.'],
    },
  ],
};

export const voice = `Write for a smart reader who does not know this story.
Open on a specific detail: a time, a number, a decision someone made. Say how something is known. Let contrast do the work. Use plain, exact words, and explain a term through what it does in the story.
Do not state the moral or say why something matters. Do not use "It's not X, it's Y", a question followed by its answer, or a neat closing line. Do not hype or reassure.
Rejected: "A chatbot answers. An agent acts. A bad answer is only text."
Preferred: "The systems in this story are language models that run in a loop: read the situation, choose a command, run it, read the result, repeat."

A finished story in this voice, from other facts. Learn how it moves from fact to fact, and use none of its content.
Its facts:
${example.claims.map((claim) => `- ${claim}`).join('\n')}
Its cards:
${example.cards.map(({ heading, body }) => `[${heading}]\n${body.join('\n')}`).join('\n')}`;
