import React, { useState, useEffect, useRef } from 'react';
import { chatWithDominic, summarizeConversationToPrompt } from '../services/gemini';

interface Message {
  role: 'user' | 'ai';
  content: string;
}

interface VoiceChatModalProps {
  onClose: () => void;
  onComplete: (prompt: string) => void;
}

export default function VoiceChatModal({ onClose, onComplete }: VoiceChatModalProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const recognitionRef = useRef<any>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Initialize Speech Recognition
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.lang = 'pt-BR';
      recognition.continuous = false;
      recognition.interimResults = false;

      recognition.onresult = async (event: any) => {
        const transcript = event.results[0][0].transcript;
        handleUserMessage(transcript);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.onerror = (event: any) => {
        console.error('Speech recognition error', event.error);
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    } else {
      alert('Reconhecimento de voz não suportado neste navegador. Use o Google Chrome.');
    }

    // Initial greeting
    speak("Olá! Sou o Dominic. Que tipo de aplicativo vamos criar hoje?");

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      window.speechSynthesis.cancel();
    };
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const speak = (text: string) => {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    
    const setVoiceAndSpeak = () => {
      const voices = window.speechSynthesis.getVoices();
      const ptVoice = voices.find(v => v.lang === 'pt-BR' && v.name.includes('Google')) || voices.find(v => v.lang.includes('pt'));
      if (ptVoice) utterance.voice = ptVoice;
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        // Auto-start listening after speaking
        setTimeout(() => startListening(), 500);
      };
      
      setMessages(prev => [...prev, { role: 'ai', content: text }]);
      window.speechSynthesis.speak(utterance);
    };

    if (window.speechSynthesis.getVoices().length === 0) {
      window.speechSynthesis.onvoiceschanged = setVoiceAndSpeak;
    } else {
      setVoiceAndSpeak();
    }
  };

  const startListening = () => {
    if (recognitionRef.current && !isSpeaking && !isProcessing) {
      try {
        recognitionRef.current.start();
        setIsListening(true);
      } catch (e) {
        console.error(e);
      }
    }
  };

  const stopListening = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      stopListening();
    } else {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      startListening();
    }
  };

  const handleUserMessage = async (text: string) => {
    setMessages(prev => [...prev, { role: 'user', content: text }]);
    setIsProcessing(true);
    try {
      const response = await chatWithDominic(messages, text);
      speak(response);
    } catch (error) {
      console.error(error);
      speak("Desculpe, ocorreu um erro ao processar sua fala.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFinish = async () => {
    window.speechSynthesis.cancel();
    if (recognitionRef.current) recognitionRef.current.stop();
    setIsProcessing(true);
    try {
      const finalPrompt = await summarizeConversationToPrompt(messages);
      onComplete(finalPrompt);
    } catch (error) {
      console.error(error);
      alert('Erro ao gerar prompt.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={onClose}></div>
      <div className="relative bg-panel-dark border border-white/10 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[600px] max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 border-b border-white/5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="size-10 rounded-full bg-primary/20 text-primary flex items-center justify-center">
              <span translate="no" className="material-symbols-outlined notranslate text-xl">record_voice_over</span>
            </div>
            <div>
              <h3 className="font-bold text-lg text-white">Falar com Dominic</h3>
              <p className="text-xs text-slate-400">Descreva sua ideia naturalmente</p>
            </div>
          </div>
          <button className="text-slate-500 hover:text-white transition-colors cursor-pointer" onClick={onClose}>
            <span translate="no" className="material-symbols-outlined notranslate">close</span>
          </button>
        </div>

        {/* Chat Area */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
          {messages.map((msg, idx) => (
            <div key={idx} className={`flex flex-col gap-2 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight px-2">
                {msg.role === 'ai' ? 'Dominic' : 'Você'}
              </span>
              <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${
                msg.role === 'ai' 
                  ? 'bg-white/5 border border-white/5 rounded-tl-none text-slate-200' 
                  : 'bg-primary/20 border border-primary/30 rounded-tr-none text-white'
              }`}>
                {msg.content}
              </div>
            </div>
          ))}
          {isProcessing && (
            <div className="flex flex-col gap-2 items-start">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight px-2">Dominic</span>
              <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-tl-none text-sm text-slate-400 flex items-center gap-2">
                <span translate="no" className="material-symbols-outlined notranslate animate-spin text-sm">sync</span>
                Pensando...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Controls */}
        <div className="p-6 border-t border-white/5 bg-background-dark/50 shrink-0 flex flex-col items-center gap-6">
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={toggleListening}
              disabled={isProcessing || isSpeaking}
              className={`size-16 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                isListening 
                  ? 'bg-red-500/20 text-red-500 border-2 border-red-500 animate-pulse shadow-[0_0_30px_rgba(239,68,68,0.3)]' 
                  : 'bg-white/10 text-white hover:bg-white/20 border border-white/10'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              <span translate="no" className="material-symbols-outlined notranslate text-3xl">
                {isListening ? 'mic' : 'mic_none'}
              </span>
            </button>
          </div>
          
          <div className="flex items-center justify-between w-full gap-4">
            <div className="text-xs text-slate-400 flex-1 text-center">
              {isSpeaking ? 'Dominic está falando...' : isListening ? 'Ouvindo...' : isProcessing ? 'Processando...' : 'Toque no microfone para falar'}
            </div>
            <button 
              onClick={handleFinish}
              disabled={messages.length < 2 || isProcessing}
              className="px-6 py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              <span translate="no" className="material-symbols-outlined notranslate text-sm">check_circle</span>
              Finalizar e Criar Prompt
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
