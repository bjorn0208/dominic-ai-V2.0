import React, { createContext, useContext, useState, ReactNode } from 'react';

export interface Message {
  role: 'user' | 'ai';
  content: string;
}

interface AppContextType {
  prompt: string;
  setPrompt: (prompt: string) => void;
  generatedCode: string;
  setGeneratedCode: (code: string) => void;
  isGenerating: boolean;
  setIsGenerating: (isGenerating: boolean) => void;
  chatHistory: Message[];
  setChatHistory: React.Dispatch<React.SetStateAction<Message[]>>;
  currentProjectId: string | null;
  setCurrentProjectId: (id: string | null) => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [prompt, setPromptState] = useState(() => localStorage.getItem('dominic_prompt') || '');
  const [generatedCode, setGeneratedCodeState] = useState(() => localStorage.getItem('dominic_code') || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [chatHistory, setChatHistoryState] = useState<Message[]>(() => {
    const saved = localStorage.getItem('dominic_chat');
    return saved ? JSON.parse(saved) : [];
  });
  const [currentProjectId, setCurrentProjectIdState] = useState<string | null>(() => localStorage.getItem('dominic_project_id'));

  const setPrompt = (p: string) => {
    setPromptState(p);
    localStorage.setItem('dominic_prompt', p);
  };

  const setGeneratedCode = (c: string) => {
    setGeneratedCodeState(c);
    localStorage.setItem('dominic_code', c);
  };

  const setChatHistory: React.Dispatch<React.SetStateAction<Message[]>> = (value) => {
    setChatHistoryState(prev => {
      const next = typeof value === 'function' ? value(prev) : value;
      localStorage.setItem('dominic_chat', JSON.stringify(next));
      return next;
    });
  };

  const setCurrentProjectId = (id: string | null) => {
    setCurrentProjectIdState(id);
    if (id) localStorage.setItem('dominic_project_id', id);
    else localStorage.removeItem('dominic_project_id');
  };

  return (
    <AppContext.Provider value={{ 
      prompt, setPrompt, 
      generatedCode, setGeneratedCode, 
      isGenerating, setIsGenerating, 
      chatHistory, setChatHistory,
      currentProjectId, setCurrentProjectId
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
}
