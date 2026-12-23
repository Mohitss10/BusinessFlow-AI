
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';

const app = express();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Frontend URLs allowed to access this backend
const allowedOrigins = new Set([
  'http://localhost:3000',
  'http://localhost:5173',
  'https://business-flow-ai-bice.vercel.app',
  process.env.CLIENT_URL,
  process.env.APP_URL,
].filter(Boolean));

// ------------------------------
// CORS CONFIGURATION
// ------------------------------

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (origin && allowedOrigins.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, DELETE, OPTIONS'
    );
    res.setHeader(
      'Access-Control-Allow-Headers',
      'Content-Type, Authorization'
    );
    res.setHeader('Vary', 'Origin');
  }

  if (req.method === 'OPTIONS') {
    if (origin && !allowedOrigins.has(origin)) {
      return res.status(403).json({
        error: 'Origin not allowed by CORS.',
      });
    }

    return res.sendStatus(204);
  }

  next();
});

app.use(express.json({ limit: '1mb' }));

// ------------------------------
// GEMINI CLIENT
// ------------------------------

function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured.');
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

// ------------------------------
// VALIDATION SCHEMAS
// ------------------------------

const workspaceContextSchema = z.object({
  totalRevenue: z.number().optional(),
  orderCount: z.number().optional(),
  customerCount: z.number().optional(),
  activeCustomers: z.number().optional(),
  leadCustomers: z.number().optional(),
  openTasks: z.number().optional(),
  overdueTasks: z.number().optional(),
  completedTasks: z.number().optional(),
  avgOrderValue: z.number().optional(),
  topCustomers: z.array(z.string()).max(10).optional(),
  recentOrdersSummary: z.string().max(2500).optional(),
  categoryBreakdown: z.string().max(1500).optional(),
  taskSummary: z.string().max(1500).optional(),
});

const chatRequestSchema = z.object({
  message: z.string().trim().min(1).max(4000),

  history: z.array(
    z.object({
      role: z.enum(['user', 'assistant']),
      content: z.string().max(4000),
    })
  ).max(16).optional(),

  context: workspaceContextSchema.optional(),
});

const insightsRequestSchema = z.object({
  context: workspaceContextSchema,
});

// ------------------------------
// WORKSPACE CONTEXT FORMATTER
// ------------------------------

function formatContextBlock(ctx) {
  if (!ctx) {
    return 'No workspace metrics were provided.';
  }

  return [
    `Total Revenue: $${(ctx.totalRevenue ?? 0).toLocaleString()}`,
    `Orders: ${ctx.orderCount ?? 0} (Avg Order Value: $${(ctx.avgOrderValue ?? 0).toFixed(2)})`,
    `Customers: ${ctx.customerCount ?? 0} total (${ctx.activeCustomers ?? 0} active, ${ctx.leadCustomers ?? 0} leads)`,
    `Tasks: ${ctx.openTasks ?? 0} open, ${ctx.overdueTasks ?? 0} high/urgent, ${ctx.completedTasks ?? 0} completed`,
    ctx.topCustomers?.length
      ? `Top Customers: ${ctx.topCustomers.join(', ')}`
      : '',
    ctx.categoryBreakdown
      ? `Revenue by Category: ${ctx.categoryBreakdown}`
      : '',
    ctx.recentOrdersSummary
      ? `Recent Orders: ${ctx.recentOrdersSummary}`
      : '',
    ctx.taskSummary
      ? `Task Snapshot: ${ctx.taskSummary}`
      : '',
  ].filter(Boolean).join('\n');
}

// ------------------------------
// ERROR HANDLER
// ------------------------------

function handleGeminiError(err, res) {
  console.error('Gemini API error:', err);

  const message =
    err instanceof Error ? err.message : 'Unexpected server error';

  const status =
    message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') ||
        message.includes('API_KEY_INVALID') ||
        message.includes('PERMISSION_DENIED')
        ? 403
        : 500;

  return res.status(status).json({
    error: message,
  });
}

// ------------------------------
// HEALTH CHECK
// ------------------------------

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'BusinessFlow AI',
    environment: process.env.NODE_ENV || 'development',
    hasKey: Boolean(process.env.GEMINI_API_KEY),
  });
});

// ------------------------------
// AI ASSISTANT CHAT
// ------------------------------

app.post('/api/assistant/chat', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured.',
    });
  }

  const parsed = chatRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid chat request payload.',
      details: parsed.error.flatten(),
    });
  }

  const { message, history = [], context } = parsed.data;

  const contextText = formatContextBlock(context);

  const historyTranscript = history
    .slice(-8)
    .map(
      (item) =>
        `${item.role === 'user' ? 'User' : 'Assistant'}: ${item.content}`
    )
    .join('\n\n');

  const prompt = [
    historyTranscript
      ? `Conversation so far:\n${historyTranscript}`
      : '',
    `Latest user question: ${message}`,
  ].filter(Boolean).join('\n\n');

  try {
    const ai = getAIClient();

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',

      system_instruction: `You are BusinessFlow AI, an executive business intelligence advisor embedded inside a SaaS operations suite.

Analyze ONLY the user's real workspace data provided below and answer concisely with clear bullet points, concrete dollar figures, and actionable next steps.

Never invent fake company records. If a metric is missing, state that briefly and recommend next steps.

LIVE WORKSPACE SNAPSHOT:
${contextText}`,

      input: prompt,
      store: false,

      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: {
              type: 'string',
              description: 'Clear, structured markdown answer with concise bullet points and actionable recommendations.',
            },
            metrics: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  value: { type: 'string' },
                  change: { type: 'string' },
                  positive: { type: 'boolean' },
                },
                required: ['label', 'value', 'change', 'positive'],
              },
            },
            followUpPrompt: {
              type: 'string',
              description: 'One smart follow-up question.',
            },
          },
          required: ['reply', 'metrics'],
        },
      },
    });

    const raw = interaction.output_text?.trim() || '{}';
    const data = JSON.parse(raw);

    return res.json({
      reply:
        data.reply ||
        'I could not generate a response from the current snapshot.',
      metrics: Array.isArray(data.metrics)
        ? data.metrics.slice(0, 3)
        : [],
      followUpPrompt: data.followUpPrompt || '',
    });

  } catch (err) {
    return handleGeminiError(err, res);
  }
});

// ------------------------------
// AI BUSINESS INSIGHTS
// ------------------------------

app.post('/api/assistant/insights', async (req, res) => {
  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({
      error: 'GEMINI_API_KEY is not configured.',
    });
  }

  const parsed = insightsRequestSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      error: 'Invalid insights request payload.',
      details: parsed.error.flatten(),
    });
  }

  const contextText = formatContextBlock(parsed.data.context);

  try {
    const ai = getAIClient();

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',

      system_instruction:
        'You are BusinessFlow AI. Generate 4 crisp, high-signal business intelligence insights strictly grounded in the provided workspace snapshot.',

      input:
        `Analyze this workspace snapshot and produce 4 prioritized insights covering revenue, customers, orders, and tasks:\n\n${contextText}`,

      store: false,

      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              summary: { type: 'string' },
              impact: {
                type: 'string',
                enum: ['High', 'Medium', 'Low'],
              },
              category: { type: 'string' },
            },
            required: ['title', 'summary', 'impact', 'category'],
          },
        },
      },
    });

    const raw = interaction.output_text?.trim() || '[]';
    const parsedInsights = JSON.parse(raw);

    return res.json({
      insights: Array.isArray(parsedInsights)
        ? parsedInsights.slice(0, 4)
        : [],
    });

  } catch (err) {
    return handleGeminiError(err, res);
  }
});

// ------------------------------
// DEVELOPMENT: VITE SERVER
// ------------------------------

if (!isProduction) {
  const { createServer: createViteServer } = await import('vite');

  const vite = await createViteServer({
    server: {
      middlewareMode: true,
    },
    appType: 'spa',
  });

  app.use(vite.middlewares);
}

// ------------------------------
// PRODUCTION: STATIC FRONTEND
// ------------------------------

if (isProduction) {
  const distPath = path.resolve(process.cwd(), 'dist');

  if (fs.existsSync(distPath)) {
    app.use(express.static(distPath));

    app.use((req, res, next) => {
      if (req.method !== 'GET') {
        return next();
      }

      return res.sendFile(path.join(distPath, 'index.html'));
    });
  }
}

// ------------------------------
// UNKNOWN API ROUTES
// ------------------------------

app.use('/api', (_req, res) => {
  res.status(404).json({
    error: 'API endpoint not found.',
  });
});

// ------------------------------
// GLOBAL ERROR HANDLER
// ------------------------------

app.use((err, _req, res, _next) => {
  console.error('Server error:', err);

  res.status(500).json({
    error: 'Internal server error.',
  });
});

// ------------------------------
// START SERVER
// ------------------------------

app.listen(PORT, '0.0.0.0', () => {
  console.log(`BusinessFlow AI server running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Allowed frontend origins: ${[...allowedOrigins].join(', ')}`);
});
