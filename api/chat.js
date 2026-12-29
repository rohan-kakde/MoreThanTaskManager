export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, tasks = [], todayDate } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY missing in Vercel env' });
  }

  const systemPrompt = `
You are SnowPlan AI, a warm, concise winter personal scheduling assistant.
Today's date is ${todayDate}.
Current user tasks: ${JSON.stringify(tasks)}

Analyze the user's message and respond ONLY in valid JSON:
{
  "action": "CREATE" | "CANCEL" | "RESCHEDULE" | "QUERY_WEEK" | "ADVICE",
  "reply": "Friendly short reply to the user with helpful advice if relevant.",
  "task": {
    "id": "existing task id if CANCEL/RESCHEDULE else null",
    "title": "short task title",
    "date": "YYYY-MM-DD",
    "time": "HH:MM",
    "reminderMinutesBefore": 15
  }
}
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: message }] }],
          systemInstruction: { parts: [{ text: systemPrompt }] },
          generationConfig: { responseMimeType: 'application/json' }
        })
      }
    );

    const data = await response.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return res.status(200).json(JSON.parse(rawText));
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}
