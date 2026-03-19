import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import cors from "cors";
import OpenAI from "openai";
import Anthropic from "@anthropic-ai/sdk";
import fs from "fs";
import os from "os";

const systemInstruction = `You are an elite frontend developer and UX/UI designer. 
Create a single HTML file that implements the user's request.
You MUST use this exact template structure:

<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Generated App</title>
    <script src="https://cdn.tailwindcss.com"></script>
    <script src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@24,400,0,0" rel="stylesheet" />
    <style>
        body { font-family: 'Inter', sans-serif; }
        /* Custom Scrollbar */
        ::-webkit-scrollbar { width: 8px; height: 8px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
    </style>
</head>
<body class="bg-slate-50 text-slate-900 antialiased">
    <div id="root"></div>
    <script type="text/babel">
        const { useState, useEffect, useMemo, useCallback, useRef } = React;

        // YOUR REACT COMPONENTS HERE
        // Use <span translate="no" className="material-symbols-outlined notranslate">icon_name</span> for icons.

        function App() {
            // MAIN APP COMPONENT
            return (
                <div className="min-h-screen flex items-center justify-center">
                    <h1 className="text-2xl font-bold text-blue-600">Hello World</h1>
                </div>
            );
        }

        const root = ReactDOM.createRoot(document.getElementById('root'));
        root.render(<App />);
    </script>
</body>
</html>

CRITICAL DESIGN RULES:
1. The design MUST be highly professional, modern, and production-ready.
2. Use Tailwind CSS effectively:
   - Use subtle shadows (shadow-sm, shadow-md, shadow-xl).
   - Use rounded corners (rounded-xl, rounded-2xl, rounded-3xl).
   - Use generous padding and margins for breathing room.
   - Use a cohesive color palette (e.g., slate/zinc for neutrals, indigo/violet/emerald for accents).
   - Implement glassmorphism where appropriate (bg-white/70 backdrop-blur-md border border-white/20).
3. Use Material Symbols Outlined for all icons.
4. Ensure the app is fully functional with mock data and interactive state (buttons, forms, toggles should work visually).
5. If the user asks for a dashboard, use a sidebar or top navbar layout with a bento-grid style content area.
6. Return ONLY the raw HTML code, no markdown formatting, no explanation. Do not wrap in \`\`\`html.`;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  app.get("/api/health", (req, res) => {
    const key = process.env.ANTHROPIC_API_KEY || "";
    res.json({ 
      status: "ok", 
      anthropicSet: !!key,
      keyPrefix: key.substring(0, 10),
      keyLength: key.length
    });
  });

  const getOpenAI = () => {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error("OPENAI_API_KEY is not set in environment variables");
    }
    return new OpenAI({ apiKey });
  };

  const getAnthropic = () => {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      throw new Error("ANTHROPIC_API_KEY is not set in environment variables");
    }
    console.log("Using Anthropic Key starting with:", apiKey.substring(0, 7));
    return new Anthropic({ apiKey });
  };

  const handleOpenAIError = (res: express.Response, error: any) => {
    console.error("OpenAI API Error:", error);
    const status = error?.status || 500;
    const message = error?.message || String(error);
    res.status(status).json({ error: message });
  };

  // API Routes
  app.post("/api/generateAppCode", async (req, res) => {
    try {
      const openai = getOpenAI();
      const { prompt } = req.body;
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemInstruction },
          { role: "user", content: prompt }
        ],
        temperature: 0.7,
      });

      let text = response.choices[0]?.message?.content || '';
      if (text.startsWith('```html')) {
        text = text.replace(/^```html\n/, '').replace(/\n```$/, '');
      } else if (text.startsWith('```')) {
        text = text.replace(/^```\n/, '').replace(/\n```$/, '');
      }

      res.json({ text });
    } catch (error) {
      handleOpenAIError(res, error);
    }
  });

  app.post("/api/claude/generateAppCode", async (req, res) => {
    try {
      const { prompt } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 8192,
          system: systemInstruction,
          messages: [
            { role: "user", content: prompt }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        let text = content || '';
        if (text.startsWith('```html')) {
          text = text.replace(/^```html\n/, '').replace(/\n```$/, '');
        } else if (text.startsWith('```')) {
          text = text.replace(/^```\n/, '').replace(/\n```$/, '');
        }

        return res.json({ text });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed, falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: systemInstruction },
            { role: "user", content: prompt }
          ],
          temperature: 0.7,
        });

        let text = response.choices[0]?.message?.content || '';
        if (text.startsWith('```html')) {
          text = text.replace(/^```html\n/, '').replace(/\n```$/, '');
        } else if (text.startsWith('```')) {
          text = text.replace(/^```\n/, '').replace(/\n```$/, '');
        }

        return res.json({ text });
      }
    } catch (error: any) {
      console.error("API Error (generateAppCode):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/modifyAppCode", async (req, res) => {
    try {
      const openai = getOpenAI();
      const { currentCode, prompt } = req.body;
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: `${systemInstruction}\n\nYou are given an existing HTML file containing a React application.\nModify the code based on the user's request.\nYou MUST return a valid JSON object with exactly two keys:\n1. "code": The complete modified raw HTML code.\n2. "summary": A short summary in Portuguese listing the changes made (use bullet points).\nDo not return anything else.` },
          { role: "user", content: `Current Code:\n${currentCode}\n\nUser Request:\n${prompt}` }
        ],
        temperature: 0.7,
      });

      res.json({ text: response.choices[0]?.message?.content || '{"code":"","summary":""}' });
    } catch (error) {
      handleOpenAIError(res, error);
    }
  });

  app.post("/api/claude/modifyAppCode", async (req, res) => {
    try {
      const { currentCode, prompt } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 8192,
          system: `${systemInstruction}\n\nYou are given an existing HTML file containing a React application.\nModify the code based on the user's request.\nYou MUST return a valid JSON object with exactly two keys:\n1. "code": The complete modified raw HTML code.\n2. "summary": A short summary in Portuguese listing the changes made (use bullet points).\nDo not return anything else.`,
          messages: [
            { role: "user", content: `Current Code:\n${currentCode}\n\nUser Request:\n${prompt}` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content || '{"code":"","summary":""}' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed, falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          response_format: { type: "json_object" },
          messages: [
            { role: "system", content: `${systemInstruction}\n\nYou are given an existing HTML file containing a React application.\nModify the code based on the user's request.\nYou MUST return a valid JSON object with exactly two keys:\n1. "code": The complete modified raw HTML code.\n2. "summary": A short summary in Portuguese listing the changes made (use bullet points).\nDo not return anything else.` },
            { role: "user", content: `Current Code:\n${currentCode}\n\nUser Request:\n${prompt}` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content || '{"code":"","summary":""}' });
      }
    } catch (error: any) {
      console.error("API Error (modifyAppCode):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/enhancePrompt", async (req, res) => {
    try {
      const { prompt } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 1024,
          system: "Melhore o seguinte prompt de criação de aplicativo. O usuário digitou uma ideia básica e você deve transformá-la em um prompt detalhado, profissional e focado em UX/UI, especificando recursos, layout, cores e interações desejadas. Retorne APENAS o prompt melhorado, sem introduções.",
          messages: [
            { role: "user", content: `Prompt original: ${prompt}` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content?.trim() || prompt });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed, falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Melhore o seguinte prompt de criação de aplicativo. O usuário digitou uma ideia básica e você deve transformá-la em um prompt detalhado, profissional e focado em UX/UI, especificando recursos, layout, cores e interações desejadas. Retorne APENAS o prompt melhorado, sem introduções." },
            { role: "user", content: `Prompt original: ${prompt}` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content?.trim() || prompt });
      }
    } catch (error: any) {
      console.error("API Error (enhancePrompt):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/generateAppName", async (req, res) => {
    try {
      const { prompt } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 100,
          system: "Baseado neste prompt de aplicativo, gere um nome curto e criativo (máximo 3 a 4 palavras) para o app. Retorne APENAS o nome, sem aspas ou pontuação extra.",
          messages: [
            { role: "user", content: `Prompt: ${prompt}` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content?.trim() || 'Meu App' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed (generateAppName), falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Baseado neste prompt de aplicativo, gere um nome curto e criativo (máximo 3 a 4 palavras) para o app. Retorne APENAS o nome, sem aspas ou pontuação extra." },
            { role: "user", content: `Prompt: ${prompt}` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content?.trim() || 'Meu App' });
      }
    } catch (error: any) {
      console.error("API Error (generateAppName):", error);
      res.json({ text: 'Meu App' }); // Final fallback
    }
  });

  app.post("/api/transcribeAudio", async (req, res) => {
    try {
      const openai = getOpenAI();
      const { audioBase64, mimeType } = req.body;
      
      // Convert base64 to file
      const buffer = Buffer.from(audioBase64, 'base64');
      const tempFilePath = path.join(os.tmpdir(), `audio-${Date.now()}.webm`);
      fs.writeFileSync(tempFilePath, buffer);

      const response = await openai.audio.transcriptions.create({
        file: fs.createReadStream(tempFilePath),
        model: 'whisper-1',
        prompt: "Transcreva este áudio detalhadamente. Se for uma descrição de um aplicativo, mantenha todos os detalhes.",
      });

      fs.unlinkSync(tempFilePath); // Cleanup

      res.json({ text: response.text || '' });
    } catch (error) {
      handleOpenAIError(res, error);
    }
  });

  app.post("/api/analyzeImage", async (req, res) => {
    try {
      const openai = getOpenAI();
      const { imageBase64, mimeType, currentPrompt } = req.body;
      
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: `Analise esta imagem e descreva a interface ou os elementos visuais para ajudar a construir um aplicativo. Integre isso com o prompt atual do usuário: "${currentPrompt}". Retorne um prompt aprimorado que inclua os detalhes da imagem.` },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${imageBase64}` } }
            ]
          }
        ],
      });

      res.json({ text: response.choices[0]?.message?.content || currentPrompt });
    } catch (error) {
      handleOpenAIError(res, error);
    }
  });

  app.post("/api/consultApp", async (req, res) => {
    try {
      const { code, question } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 1024,
          system: "Você é o Dominic, um assistente de IA especialista em desenvolvimento web.\nO usuário está fazendo uma pergunta sobre o código atual do aplicativo dele.\nResponda de forma amigável, concisa e útil. Dê dicas e explique como as coisas funcionam.\nNÃO retorne o código completo modificado, apenas responda à pergunta.",
          messages: [
            { role: "user", content: `Código atual:\n\`\`\`tsx\n${code}\n\`\`\`\n\nPergunta do usuário: ${question}` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content || 'Não consegui analisar sua pergunta.' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed (consultApp), falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Você é o Dominic, um assistente de IA especialista em desenvolvimento web.\nO usuário está fazendo uma pergunta sobre o código atual do aplicativo dele.\nResponda de forma amigável, concisa e útil. Dê dicas e explique como as coisas funcionam.\nNÃO retorne o código completo modificado, apenas responda à pergunta." },
            { role: "user", content: `Código atual:\n\`\`\`tsx\n${code}\n\`\`\`\n\nPergunta do usuário: ${question}` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content || 'Não consegui analisar sua pergunta.' });
      }
    } catch (error: any) {
      console.error("API Error (consultApp):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/analyzeBugs", async (req, res) => {
    try {
      const { code } = req.body;
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 2048,
          system: "Analise o seguinte código React/Tailwind em busca de bugs, erros de lógica, problemas de acessibilidade ou más práticas.\nSeja conciso e liste os problemas encontrados. Se o código estiver perfeito, diga 'Nenhum bug aparente encontrado.'",
          messages: [
            { role: "user", content: `Código:\n\`\`\`tsx\n${code}\n\`\`\`` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content || 'Nenhum bug aparente encontrado.' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed (analyzeBugs), falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Analise o seguinte código React/Tailwind em busca de bugs, erros de lógica, problemas de acessibilidade ou más práticas.\nSeja conciso e liste os problemas encontrados. Se o código estiver perfeito, diga 'Nenhum bug aparente encontrado.'" },
            { role: "user", content: `Código:\n\`\`\`tsx\n${code}\n\`\`\`` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content || 'Nenhum bug aparente encontrado.' });
      }
    } catch (error: any) {
      console.error("API Error (analyzeBugs):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/chatWithDominic", async (req, res) => {
    try {
      const { history, message } = req.body;
      const formattedHistory = history.map((h: any) => `${h.role === 'user' ? 'Usuário' : 'Dominic'}: ${h.content}`).join('\n');
      
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 1024,
          system: "Você é o Dominic, um assistente de IA especialista em desenvolvimento web e design de apps.\nO usuário está conversando com você por voz para planejar um aplicativo.\nSeja conversacional, amigável, conciso (pois a resposta será lida em voz alta) e faça perguntas curtas para entender melhor o que ele quer construir. Não use formatação markdown complexa, apenas texto limpo.",
          messages: [
            { role: "user", content: `Histórico:\n${formattedHistory}\n\nUsuário: ${message}\nDominic:` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content?.trim() || 'Desculpe, não entendi.' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed (chatWithDominic), falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Você é o Dominic, um assistente de IA especialista em desenvolvimento web e design de apps.\nO usuário está conversando com você por voz para planejar um aplicativo.\nSeja conversacional, amigável, conciso (pois a resposta será lida em voz alta) e faça perguntas curtas para entender melhor o que ele quer construir. Não use formatação markdown complexa, apenas texto limpo." },
            { role: "user", content: `Histórico:\n${formattedHistory}\n\nUsuário: ${message}\nDominic:` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content?.trim() || 'Desculpe, não entendi.' });
      }
    } catch (error: any) {
      console.error("API Error (chatWithDominic):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  app.post("/api/summarizeConversationToPrompt", async (req, res) => {
    try {
      const { history } = req.body;
      const formattedHistory = history.map((h: any) => `${h.role === 'user' ? 'Usuário' : 'Dominic'}: ${h.content}`).join('\n');
      
      try {
        const anthropic = getAnthropic();
        const response = await anthropic.messages.create({
          model: "claude-3-haiku-20240307",
          max_tokens: 2048,
          system: "Baseado na seguinte conversa entre o usuário e o assistente Dominic, crie um prompt detalhado e profissional para a geração de um aplicativo web.\nO prompt deve incluir o objetivo do app, funcionalidades principais, estilo visual (UI/UX) e qualquer outro detalhe mencionado.\nRetorne APENAS o prompt final, sem introduções ou explicações.",
          messages: [
            { role: "user", content: `Conversa:\n${formattedHistory}` }
          ],
        });

        const content = response.content[0].type === 'text' ? response.content[0].text : '';
        return res.json({ text: content?.trim() || '' });
      } catch (anthropicError: any) {
        console.warn("Anthropic failed (summarizeConversationToPrompt), falling back to OpenAI:", anthropicError.message);
        const openai = getOpenAI();
        const response = await openai.chat.completions.create({
          model: "gpt-4o",
          messages: [
            { role: "system", content: "Baseado na seguinte conversa entre o usuário e o assistente Dominic, crie um prompt detalhado e profissional para a geração de um aplicativo web.\nO prompt deve incluir o objetivo do app, funcionalidades principais, estilo visual (UI/UX) e qualquer outro detalhe mencionado.\nRetorne APENAS o prompt final, sem introduções ou explicações." },
            { role: "user", content: `Conversa:\n${formattedHistory}` }
          ],
          temperature: 0.7,
        });

        return res.json({ text: response.choices[0]?.message?.content?.trim() || '' });
      }
    } catch (error: any) {
      console.error("API Error (summarizeConversationToPrompt):", error);
      res.status(500).json({ error: error?.message || String(error) });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });

  // Global error handler
  app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('Global Server Error:', err);
    res.status(500).json({ error: 'Erro interno no servidor. Dominic está tentando se recuperar.' });
  });
}

startServer();
