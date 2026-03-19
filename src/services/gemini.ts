// Helper to handle API errors
async function fetchFromAPI(endpoint: string, body: any): Promise<string> {
  try {
    const response = await fetch(`/api/${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error || `API Error: ${response.status}`);
    }

    const data = await response.json();
    return data.text;
  } catch (error: any) {
    console.error(`Error in ${endpoint}:`, error);
    
    const errorMessage = error?.message || String(error);
    
    // Check for Quota Exceeded (429) or Invalid Key (404/401) or Low Credits (402)
    if (errorMessage.includes('429') || errorMessage.includes('RESOURCE_EXHAUSTED') || 
        errorMessage.includes('404') || errorMessage.includes('NOT_FOUND') ||
        errorMessage.includes('API_KEY_INVALID') || errorMessage.includes('401') ||
        errorMessage.includes('ANTHROPIC_LOW_CREDITS') || errorMessage.includes('402')) {
      
      // Throw a specific error that the UI can recognize
      const customError = new Error('GEMINI_AUTH_OR_QUOTA_ERROR');
      (customError as any).originalError = error;
      throw customError;
    }
    
    throw error;
  }
}

export async function generateAppCode(prompt: string, model: 'openai' | 'claude' = 'claude'): Promise<string> {
  const endpoint = model === 'claude' ? 'claude/generateAppCode' : 'generateAppCode';
  return fetchFromAPI(endpoint, { prompt });
}

export async function modifyAppCode(currentCode: string, prompt: string, model: 'openai' | 'claude' = 'claude'): Promise<{code: string, summary: string}> {
  const endpoint = model === 'claude' ? 'claude/modifyAppCode' : 'modifyAppCode';
  const responseText = await fetchFromAPI(endpoint, { currentCode, prompt });
  try {
    const parsed = JSON.parse(responseText);
    let code = parsed.code || '';
    if (code.startsWith('```html')) {
      code = code.replace(/^```html\n/, '').replace(/\n```$/, '');
    } else if (code.startsWith('```')) {
      code = code.replace(/^```\n/, '').replace(/\n```$/, '');
    }
    return { code, summary: parsed.summary || 'Código atualizado com sucesso!' };
  } catch (e) {
    return { code: responseText, summary: 'Código atualizado com sucesso!' };
  }
}

export async function enhancePrompt(prompt: string): Promise<string> {
  try {
    return await fetchFromAPI('enhancePrompt', { prompt });
  } catch (error: any) {
    if (error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR') throw error;
    return prompt;
  }
}

export async function generateAppName(prompt: string): Promise<string> {
  try {
    return await fetchFromAPI('generateAppName', { prompt });
  } catch (error: any) {
    if (error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR') throw error;
    return 'Meu App';
  }
}

export async function transcribeAudio(audioBase64: string, mimeType: string): Promise<string> {
  return fetchFromAPI('transcribeAudio', { audioBase64, mimeType });
}

export async function analyzeImage(imageBase64: string, mimeType: string, currentPrompt: string): Promise<string> {
  return fetchFromAPI('analyzeImage', { imageBase64, mimeType, currentPrompt });
}

export async function consultApp(code: string, question: string): Promise<string> {
  return fetchFromAPI('consultApp', { code, question });
}

export async function analyzeBugs(code: string): Promise<string> {
  return fetchFromAPI('analyzeBugs', { code });
}

export async function chatWithDominic(history: {role: string, content: string}[], message: string): Promise<string> {
  return fetchFromAPI('chatWithDominic', { history, message });
}

export async function summarizeConversationToPrompt(history: {role: string, content: string}[]): Promise<string> {
  return fetchFromAPI('summarizeConversationToPrompt', { history });
}
