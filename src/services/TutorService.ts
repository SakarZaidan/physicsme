import type { Challenge, ChallengeAttempt } from '../types';

const GEMINI_URL =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

export class TutorService {
  private apiKey: string;
  constructor(apiKey: string) { this.apiKey = apiKey; }

  async getFeedback(challenge: Challenge, recentAttempts: ChallengeAttempt[]): Promise<string> {
    if (!this.apiKey) return this.fallback(challenge, recentAttempts.length);

    const prompt = this.buildPrompt(challenge, recentAttempts);

    try {
      const res = await fetch(`${GEMINI_URL}?key=${this.apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.7, maxOutputTokens: 200 },
        }),
      });

      if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);
      const data = await res.json();
      return data.candidates?.[0]?.content?.parts?.[0]?.text ?? this.fallback(challenge, recentAttempts.length);
    } catch (err) {
      console.warn('Tutor API failed, using fallback:', err);
      return this.fallback(challenge, recentAttempts.length);
    }
  }

  private fallback(challenge: Challenge, attempts: number): string {
    const idx = Math.min(attempts, challenge.hints.length - 1);
    return challenge.hints[idx] ?? 'Keep experimenting! Physics rewards curiosity.';
  }

  private buildPrompt(challenge: Challenge, attempts: ChallengeAttempt[]): string {
    const recent = attempts
      .slice(-3)
      .map((a, i) => `Attempt ${i + 1}: ${JSON.stringify(a.parameters)} → result=${JSON.stringify(a.result)}, success=${a.success}`)
      .join('\n');

    return `You are a friendly, encouraging physics tutor for a high school student using an interactive body-tracking app.

CHALLENGE: ${challenge.title}
GOAL: ${challenge.description}
CONCEPT: ${challenge.conceptTaught}

RECENT ATTEMPTS:
${recent || 'None yet'}

Write ONE short hint (2–3 sentences). Be specific to their attempt pattern. Encourage discovery — do NOT give the exact answer. Connect to the physics concept. Keep it conversational and warm.`;
  }
}
