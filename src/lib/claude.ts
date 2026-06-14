import Anthropic from '@anthropic-ai/sdk';
import type { Location, ReviewPromptsResponse } from './types';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY! });

/**
 * COMPLIANT review assistance.
 *
 * We do NOT generate a finished review for the customer to paste — Google's
 * 2026 policy auto-removes AI-written review text, and it's deceptive.
 * Instead we return short, personalized TALKING POINTS that jog the customer's
 * memory so they write their own genuine words quickly. The keywords/products
 * are used only to make the prompts relevant, never to script the answer.
 */
export async function generateReviewPrompts(
  loc: Location
): Promise<ReviewPromptsResponse> {
  const system = `You help a happy customer write their OWN genuine Google review.
You NEVER write the review for them. You ONLY return short prompting questions
that help them recall their real experience. Keep it warm and specific to this
business. Return STRICT JSON only, no markdown, shape:
{"intro": string, "prompts": string[4]}`;

  const user = `Business: ${loc.name}${loc.city ? ', ' + loc.city : ''}
What they do: ${loc.business_blurb ?? ''}
Popular items: ${(loc.products ?? []).join(', ')}
Each prompt: one friendly question (max 12 words) that nudges a real memory
(what they ordered, who served them, the occasion, what stood out). Do not
mention SEO. Do not write any example review sentence.`;

  const res = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 400,
    system,
    messages: [{ role: 'user', content: user }],
  });

  const text = res.content
    .filter((b) => b.type === 'text')
    .map((b: any) => b.text)
    .join('')
    .replace(/```json|```/g, '')
    .trim();

  try {
    const parsed = JSON.parse(text);
    return {
      intro: parsed.intro ?? 'A few things you might mention:',
      prompts: Array.isArray(parsed.prompts) ? parsed.prompts.slice(0, 4) : [],
    };
  } catch {
    return {
      intro: 'A few things you might mention:',
      prompts: [
        'What did you order today?',
        'Was it for a special occasion?',
        'Who served you, and how was the service?',
        'What would make you come back?',
      ],
    };
  }
}

/**
 * Internal-only triage of a private feedback message. Runs server-side on the
 * dashboard, never shown to the customer. Helps you sort the service-recovery
 * inbox by sentiment and theme.
 */
export async function triageFeedback(message: string): Promise<{
  sentiment: string;
  category: string;
  ai_summary: string;
}> {
  const res = await anthropic.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 250,
    system:
      'Classify customer feedback for an internal service-recovery inbox. ' +
      'Return STRICT JSON: {"sentiment":"negative|neutral|mixed",' +
      '"category":"service|product|wait_time|cleanliness|pricing|other",' +
      '"ai_summary": string (max 20 words)}',
    messages: [{ role: 'user', content: message }],
  });

  const text = res.content
    .filter((b) => b.type === 'text')
    .map((b: any) => b.text)
    .join('')
    .replace(/```json|```/g, '')
    .trim();

  try {
    return JSON.parse(text);
  } catch {
    return { sentiment: 'neutral', category: 'other', ai_summary: '' };
  }
}
