import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import archiver from 'archiver';
import { Readable } from 'stream';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Initialize OpenAI (you'll need to set OPENAI_API_KEY in your environment)
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || 'your-openai-api-key-here'
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Set EJS as template engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Bot templates for different platforms
const botTemplates = {
  discord: {
    dependencies: {
      "discord.js": "^14.14.1",
      "dotenv": "^16.3.1"
    },
    envTemplate: `DISCORD_TOKEN=your_discord_bot_token_here\nCLIENT_ID=your_client_id_here`,
    baseCode: `import { Client, GatewayIntentBits, Events } from 'discord.js';
import dotenv from 'dotenv';

dotenv.config();

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, readyClient => {
  console.log(\`Ready! Logged in as \${readyClient.user.tag}\`);
});

// Generated bot functionality will be added here

client.login(process.env.DISCORD_TOKEN);`
  },
  telegram: {
    dependencies: {
      "node-telegram-bot-api": "^0.66.0",
      "dotenv": "^16.3.1"
    },
    envTemplate: `TELEGRAM_BOT_TOKEN=your_telegram_bot_token_here`,
    baseCode: `import TelegramBot from 'node-telegram-bot-api';
import dotenv from 'dotenv';

dotenv.config();

const bot = new TelegramBot(process.env.TELEGRAM_BOT_TOKEN, { polling: true });

console.log('Telegram bot is running...');

// Generated bot functionality will be added here`
  },
  whop: {
    dependencies: {
      "whop-sdk": "^2.0.0",
      "express": "^4.18.2",
      "dotenv": "^16.3.1"
    },
    envTemplate: `WHOP_API_KEY=your_whop_api_key_here\nWHOP_WEBHOOK_SECRET=your_webhook_secret_here`,
    baseCode: `import { Whop } from 'whop-sdk';
import express from 'express';
import dotenv from 'dotenv';

dotenv.config();

const whop = new Whop({
  apiKey: process.env.WHOP_API_KEY,
});

const app = express();
app.use(express.json());

console.log('Whop Chat bot is running...');

// Generated bot functionality will be added here

app.listen(3000, () => {
  console.log('Server running on port 3000');
});`
  }
};

// Routes
app.get('/', (req, res) => {
  res.render('index', { title: 'AI Bot Maker' });
});

app.post('/generate-bot', async (req, res) => {
  try {
    const { prompt, platform } = req.body;
    
    if (!prompt || !platform) {
      return res.status(400).json({ error: 'Prompt and platform are required' });
    }

    if (!botTemplates[platform]) {
      return res.status(400).json({ error: 'Unsupported platform' });
    }

    // Create AI prompt for code generation
    const aiPrompt = `Generate Node.js bot code for ${platform} platform with the following requirements: "${prompt}".
    
    Platform: ${platform}
    Base template: ${botTemplates[platform].baseCode}
    
    Requirements:
    - Use modern JavaScript (ES6+) with import/export
    - Follow ${platform} best practices
    - Include error handling
    - Add comments for clarity
    - Implement the specific functionality described in the prompt
    - Return only the complete bot code that replaces the base template
    - Do not include package.json or setup instructions
    
    Generate functional, production-ready code that fulfills the prompt requirements.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: "You are an expert bot developer. Generate clean, functional bot code based on user requirements. Return only the complete bot code without explanations."
        },
        {
          role: "user",
          content: aiPrompt
        }
      ],
      max_tokens: 2000,
      temperature: 0.7,
    });

    const generatedCode = completion.choices[0]?.message?.content || botTemplates[platform].baseCode;
    
    const botData = {
      code: generatedCode,
      platform,
      prompt,
      dependencies: botTemplates[platform].dependencies,
      envTemplate: botTemplates[platform].envTemplate
    };

    res.json({ success: true, bot: botData });
  } catch (error) {
    console.error('Error generating bot:', error);
    res.status(500).json({ error: 'Failed to generate bot code' });
  }
});

app.post('/download-bot', async (req, res) => {
  try {
    const { code, platform, dependencies, envTemplate } = req.body;
    
    if (!code || !platform) {
      return res.status(400).json({ error: 'Code and platform are required' });
    }

    // Create package.json for the bot
    const packageJson = {
      name: `${platform}-bot`,
      version: "1.0.0",
      type: "module",
      description: `AI-generated ${platform} bot`,
      main: "bot.js",
      scripts: {
        start: "node bot.js",
        dev: "node --watch bot.js"
      },
      dependencies: dependencies || {},
      keywords: [platform, "bot", "ai-generated"],
      author: "AI Bot Maker"
    };

    // Create README
    const readme = `# ${platform.charAt(0).toUpperCase() + platform.slice(1)} Bot

This bot was generated using AI Bot Maker.

## Setup

1. Install dependencies:
   \`\`\`bash
   npm install
   \`\`\`

2. Configure environment variables:
   - Copy \`.env.example\` to \`.env\`
   - Fill in your ${platform} bot credentials

3. Run the bot:
   \`\`\`bash
   npm start
   \`\`\`

## Development

Run in development mode with auto-reload:
\`\`\`bash
npm run dev
\`\`\`

Generated with ❤️ by AI Bot Maker
`;

    // Set response headers for ZIP download
    res.set({
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${platform}-bot.zip"`
    });

    // Create ZIP archive
    const archive = archiver('zip', { zlib: { level: 9 } });
    
    archive.on('error', (err) => {
      console.error('Archive error:', err);
      res.status(500).json({ error: 'Failed to create ZIP file' });
    });

    archive.pipe(res);

    // Add files to archive
    archive.append(code, { name: 'bot.js' });
    archive.append(JSON.stringify(packageJson, null, 2), { name: 'package.json' });
    archive.append(envTemplate, { name: '.env.example' });
    archive.append(readme, { name: 'README.md' });

    await archive.finalize();
  } catch (error) {
    console.error('Error creating download:', error);
    res.status(500).json({ error: 'Failed to create download' });
  }
});

app.get('/preview/:id', (req, res) => {
  res.render('preview', { title: 'Bot Preview - AI Bot Maker' });
});

// Cloudflare Workers compatibility
export default {
  fetch: async (request, env, ctx) => {
    // For Cloudflare Workers deployment
    return app(request);
  }
};

// Start server (for local development)
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => {
    console.log(`🤖 AI Bot Maker running on http://localhost:${PORT}`);
    console.log('📝 Set your OPENAI_API_KEY environment variable to enable AI generation');
  });
}