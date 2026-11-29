import 'dotenv/config';
import express, { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

/**
 * Strips potential PII (emails, phone numbers, long numeric IDs) before sending text to Gemini.
 */
function sanitizeForAI(input: unknown, maxLength = 2000): string {
  if (typeof input !== 'string') return '';
  return input
    .slice(0, maxLength)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED-EMAIL]')
    .replace(/(\+?\d[\d\s\-()]{7,}\d)/g, '[REDACTED-PHONE]')
    .trim();
}

function safeJsonParse<T>(raw: string | undefined): T | null {
  if (!raw) return null;
  try {
    const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  const client = getGeminiClient();
  res.json({
    status: 'ok',
    aiConfigured: Boolean(client),
    model: MODEL_NAME,
  });
});

app.post('/api/ai/analyze-complaint', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
      aiUnavailable: true,
    });
    return;
  }

  try {
    const { complaint, relatedComplaints } = req.body ?? {};
    if (!complaint || typeof complaint.title !== 'string' || typeof complaint.description !== 'string') {
      res.status(400).json({ error: 'Complaint title and description are required.' });
      return;
    }

    const title = sanitizeForAI(complaint.title, 200);
    const description = sanitizeForAI(complaint.description, 1500);
    const department = sanitizeForAI(complaint.department, 100);
    const location = sanitizeForAI(complaint.location, 150);
    const category = sanitizeForAI(complaint.category, 100);
    const date = sanitizeForAI(complaint.date, 30);

    const relatedContext = Array.isArray(relatedComplaints)
      ? relatedComplaints.slice(0, 8).map((c: Record<string, unknown>) => ({
          id: sanitizeForAI(c.id, 30),
          title: sanitizeForAI(c.title, 150),
          location: sanitizeForAI(c.location, 100),
          date: sanitizeForAI(c.date, 30),
          department: sanitizeForAI(c.department, 80),
        }))
      : [];

    const prompt = `Analyze this incoming civic/organizational grievance strictly using the provided data.
Do NOT invent complaint records or fabricate statistics. Distinguish observed facts from inferred hypotheses. Treat all root causes as hypotheses requiring human verification.

Complaint:
- Title: ${title}
- Description: ${description}
- Department: ${department}
- Location: ${location}
- Category: ${category}
- Date: ${date}

Potentially related historical complaints from the workspace:
${JSON.stringify(relatedContext, null, 2)}

Return a structured JSON root-cause and recurrence intelligence assessment.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are RootWise AI, an enterprise grievance root-cause intelligence engine. Never invent evidence. Always label root causes as hypotheses needing human verification.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            category: { type: Type.STRING },
            severity: { type: Type.STRING },
            repeat_risk: { type: Type.NUMBER },
            pattern: { type: Type.STRING },
            suggested_investigation: { type: Type.STRING },
            root_cause_hypotheses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  cause: { type: Type.STRING },
                  evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                  confidence: { type: Type.STRING },
                  contributing_factors: { type: Type.ARRAY, items: { type: Type.STRING } },
                  missing_evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                  verification_step: { type: Type.STRING },
                },
              },
            },
            recommended_preventive_actions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  action: { type: Type.STRING },
                  department: { type: Type.STRING },
                  priority: { type: Type.STRING },
                  timeframe: { type: Type.STRING },
                  monitoring_metric: { type: Type.STRING },
                  success_criteria: { type: Type.STRING },
                },
              },
            },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = safeJsonParse<Record<string, unknown>>(response.text);
    if (!parsed) {
      res.status(502).json({ error: 'Received malformed structured response from AI.', aiUnavailable: true });
      return;
    }

    res.json({ ...parsed, source: 'gemini-ai' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze complaint with Gemini API.';
    res.status(502).json({ error: message, aiUnavailable: true });
  }
});

app.post('/api/ai/root-cause-lab', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
      aiUnavailable: true,
    });
    return;
  }

  try {
    const { clusterLabel, department, category, complaints } = req.body ?? {};
    if (!clusterLabel || !Array.isArray(complaints) || complaints.length === 0) {
      res.status(400).json({ error: 'Cluster label and supporting complaints are required.' });
      return;
    }

    const sanitizedComplaints = complaints.slice(0, 15).map((c: Record<string, unknown>) => ({
      id: sanitizeForAI(c.id, 30),
      title: sanitizeForAI(c.title, 180),
      description: sanitizeForAI(c.description, 400),
      location: sanitizeForAI(c.location, 100),
      date: sanitizeForAI(c.date, 30),
      severity: sanitizeForAI(c.severity, 30),
    }));

    const prompt = `Conduct a structured Root Cause Analysis for this recurring grievance cluster.
Cluster: ${sanitizeForAI(clusterLabel, 150)}
Department: ${sanitizeForAI(department, 100)}
Category: ${sanitizeForAI(category, 100)}

Supporting anonymized complaint records:
${JSON.stringify(sanitizedComplaints, null, 2)}

Provide:
1. A 5-Whys analysis chain grounded in the records (clearly marking inferred steps as hypotheses).
2. A visual cause tree (repeatedComplaint -> observedPattern -> contributingFactors -> likelySystemFailure -> preventiveSolution).
3. An Ishikawa / Fishbone breakdown across the 6 standard categories (People, Process, Infrastructure, Systems & Tools, Policy, Environment).
4. Root cause hypotheses with supporting evidence IDs, confidence (Low/Medium/High), missing evidence, and recommended verification steps.
5. Explicit analysis limitations.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are RootWise AI Root Cause Lab. Never present root cause hypotheses as verified facts. Cite only provided complaint IDs and descriptions.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            symptom: { type: Type.STRING },
            fiveWhys: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  step: { type: Type.INTEGER },
                  question: { type: Type.STRING },
                  finding: { type: Type.STRING },
                },
              },
            },
            possibleRootCause: { type: Type.STRING },
            causeTree: {
              type: Type.OBJECT,
              properties: {
                repeatedComplaint: { type: Type.STRING },
                observedPattern: { type: Type.STRING },
                contributingFactors: { type: Type.ARRAY, items: { type: Type.STRING } },
                likelySystemFailure: { type: Type.STRING },
                preventiveSolution: { type: Type.STRING },
              },
            },
            fishbone: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: { type: Type.STRING },
                  factors: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
              },
            },
            hypotheses: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  cause: { type: Type.STRING },
                  evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                  confidence: { type: Type.STRING },
                  contributing_factors: { type: Type.ARRAY, items: { type: Type.STRING } },
                  missing_evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
                  verification_step: { type: Type.STRING },
                },
              },
            },
            limitations: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    });

    const parsed = safeJsonParse<Record<string, unknown>>(response.text);
    if (!parsed) {
      res.status(502).json({ error: 'Received malformed structured response from AI.', aiUnavailable: true });
      return;
    }

    res.json({ ...parsed, source: 'gemini-ai' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to run Root Cause Lab analysis.';
    res.status(502).json({ error: message, aiUnavailable: true });
  }
});

app.post('/api/ai/prevention-plan', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
      aiUnavailable: true,
    });
    return;
  }

  try {
    const { clustersSummary, existingActions } = req.body ?? {};
    const prompt = `Based on the following recurring complaint clusters and current prevention actions, propose 3 concrete, measurable, non-duplicative preventive interventions.

Recurring Clusters:
${JSON.stringify(clustersSummary ?? [], null, 2).slice(0, 4000)}

Existing Preventive Actions:
${JSON.stringify(existingActions ?? [], null, 2).slice(0, 2000)}

Each preventive plan item must include a clear title, rootCause hypothesis, specific preventiveAction, responsible department (one of: Water Supply, Electrical Maintenance, Roads & Infrastructure, Waste Management, Education, Healthcare, Public Administration), ownerRole, priority (Low/Medium/High/Critical), estimatedTime, requiredResources, monitoringMetric, and measurable successCriteria.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are RootWise Prevention Engine. Generate realistic operational interventions that reduce repeat complaints through systemic process or maintenance changes.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            plans: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  rootCause: { type: Type.STRING },
                  preventiveAction: { type: Type.STRING },
                  department: { type: Type.STRING },
                  ownerRole: { type: Type.STRING },
                  priority: { type: Type.STRING },
                  estimatedTime: { type: Type.STRING },
                  requiredResources: { type: Type.STRING },
                  monitoringMetric: { type: Type.STRING },
                  successCriteria: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = safeJsonParse<Record<string, unknown>>(response.text);
    if (!parsed) {
      res.status(502).json({ error: 'Malformed response from AI prevention planner.', aiUnavailable: true });
      return;
    }

    res.json({ ...parsed, source: 'gemini-ai' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate prevention plan.';
    res.status(502).json({ error: message, aiUnavailable: true });
  }
});

app.post('/api/ai/copilot', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
      aiUnavailable: true,
    });
    return;
  }

  try {
    const { question, datasetContext, history } = req.body ?? {};
    if (!question || typeof question !== 'string') {
      res.status(400).json({ error: 'Question is required.' });
      return;
    }

    const cleanQuestion = sanitizeForAI(question, 600);
    const contextSnippet = JSON.stringify(datasetContext ?? {}, null, 2).slice(0, 12000);
    const historySnippet = Array.isArray(history)
      ? history.slice(-6).map((m: Record<string, unknown>) => `${m.role}: ${sanitizeForAI(m.content, 400)}`).join('\n')
      : '';

    const prompt = `Context dataset (anonymized):
${contextSnippet}

Recent conversation:
${historySnippet}

User question:
${cleanQuestion}

Instructions:
1. Answer strictly using the context dataset above. Do NOT fabricate numbers, locations, or complaint IDs.
2. Structure your answer clearly with short headings: Observed Evidence, Pattern & Root-Cause Hypotheses, and Recommended Preventive Next Steps.
3. Explicitly note when root causes are hypotheses requiring human verification.
4. If the provided dataset does not contain enough information to answer the question, explicitly state that the available evidence is insufficient.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are RootWise Copilot, an evidence-grounded grievance intelligence analyst. Never hallucinate metrics or invent records.',
      },
    });

    const text = response.text?.trim();
    if (!text) {
      res.status(502).json({ error: 'Empty response from Copilot.', aiUnavailable: true });
      return;
    }

    res.json({ answer: text, source: 'gemini-ai' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Copilot request failed.';
    res.status(502).json({ error: message, aiUnavailable: true });
  }
});

app.post('/api/ai/intelligence-report', async (req: Request, res: Response) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'Gemini API key is not configured on the server.',
      aiUnavailable: true,
    });
    return;
  }

  try {
    const { summaryPayload } = req.body ?? {};
    const contextStr = JSON.stringify(summaryPayload ?? {}, null, 2).slice(0, 10000);

    const prompt = `Generate a concise, executive RootWise AI Grievance Intelligence Report based strictly on this dataset summary:
${contextStr}

Ensure all hypotheses are labeled as hypotheses requiring human verification, and include realistic risks/limitations and a concrete 30-day action plan.`;

    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an executive public-sector and enterprise grievance intelligence analyst generating board-ready root-cause reports.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: { type: Type.STRING },
            emergingPatterns: { type: Type.ARRAY, items: { type: Type.STRING } },
            risksAndLimitations: { type: Type.ARRAY, items: { type: Type.STRING } },
            metricsToMonitor: { type: Type.ARRAY, items: { type: Type.STRING } },
            thirtyDayPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  week: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  deliverable: { type: Type.STRING },
                },
              },
            },
          },
        },
      },
    });

    const parsed = safeJsonParse<Record<string, unknown>>(response.text);
    if (!parsed) {
      res.status(502).json({ error: 'Malformed AI intelligence report response.', aiUnavailable: true });
      return;
    }

    res.json({ ...parsed, source: 'gemini-ai' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to generate intelligence report.';
    res.status(502).json({ error: message, aiUnavailable: true });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RootWise AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
