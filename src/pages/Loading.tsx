import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { generateAppCode, generateAppName } from '../services/gemini';
import Logo from '../components/Logo';

export default function Loading() {
  const navigate = useNavigate();
  const { prompt, setGeneratedCode, setIsGenerating, setChatHistory, setCurrentProjectId } = useAppContext();
  const { user } = useAuth();
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('Iniciando...');
  const calledRef = useRef(false);

  useEffect(() => {
    if (!prompt) {
      navigate('/');
      return;
    }

    if (calledRef.current) return;
    calledRef.current = true;

    let progressInterval: NodeJS.Timeout;

    const startGeneration = async () => {
      setIsGenerating(true);
      
      // Start fake progress
      progressInterval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 95) return 95; // Hold at 95% until done
          return prev + 1;
        });
      }, 100);

      try {
        const [code, appName] = await Promise.all([
          generateAppCode(prompt),
          generateAppName(prompt)
        ]);
        
        setGeneratedCode(code);
        setChatHistory([
          { role: 'ai', content: 'App gerado com sucesso! O que você gostaria de alterar agora?' }
        ]);

        if (user) {
          try {
            const docRef = await addDoc(collection(db, 'projects'), {
              userId: user.uid,
              name: appName,
              prompt: prompt,
              code: code,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp()
            });
            setCurrentProjectId(docRef.id);
          } catch (error) {
            console.error('Error saving project:', error);
          }
        }
        
        clearInterval(progressInterval);
        setProgress(100);
        
        setTimeout(() => {
          setIsGenerating(false);
          navigate('/workspace');
        }, 500);

      } catch (error: any) {
        console.error(error);
        clearInterval(progressInterval);
        setIsGenerating(false);
        
        if (error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR') {
          if (window.aistudio?.openSelectKey) {
            await window.aistudio.openSelectKey();
            navigate('/'); // Go back to try again
          } else {
            alert('Limite de cota atingido, saldo insuficiente ou erro de chave API na Anthropic. Por favor, verifique sua conta em console.anthropic.com.');
            navigate('/');
          }
        } else {
          alert(`Erro na geração: ${error.message}. Verifique se a chave ANTHROPIC_API_KEY foi configurada corretamente nas Settings.`);
          navigate('/');
        }
      }
    };

    startGeneration();

    return () => {
      if (progressInterval) clearInterval(progressInterval);
    };
  }, [prompt, navigate, setGeneratedCode, setIsGenerating, setChatHistory, user, setCurrentProjectId]);

  useEffect(() => {
    if (progress < 25) {
      setStatus('Agente de Planejamento estruturando a arquitetura...');
    } else if (progress < 50) {
      setStatus('Agente de Design criando a interface (UI/UX)...');
    } else if (progress < 75) {
      setStatus('Agente de Desenvolvimento escrevendo o código...');
    } else if (progress < 100) {
      setStatus('Agente de Revisão finalizando e otimizando...');
    } else {
      setStatus('Concluído!');
    }
  }, [progress]);

  return (
    <div className="relative flex h-auto min-h-screen w-full flex-col bg-background-dark overflow-x-hidden">
      <div className="layout-container flex h-full grow flex-col">
        <header className="flex items-center justify-between border-b border-primary/20 px-6 py-4 md:px-20 lg:px-40">
          <div className="flex items-center gap-4">
            <Logo className="size-8" />
            <h2 className="text-white text-xl font-bold tracking-tight">Dominic AI</h2>
          </div>
          <div className="flex gap-4">
            <button className="flex items-center justify-center rounded-lg h-10 bg-primary/20 text-white px-3 transition-colors hover:bg-primary hover:text-white cursor-pointer">
              <span translate="no" className="material-symbols-outlined notranslate text-xl">settings</span>
            </button>
            <button 
              onClick={() => navigate('/')}
              className="flex items-center justify-center rounded-lg h-10 bg-primary text-white px-4 font-semibold text-sm transition-opacity hover:opacity-90 cursor-pointer"
            >
              Pausar Processo
            </button>
          </div>
        </header>
        <main className="flex-1 flex flex-col max-w-5xl mx-auto w-full px-6 py-12 gap-8">
          <div className="flex flex-col gap-4 text-center items-center">
            <h1 className="text-white text-4xl lg:text-5xl font-black leading-tight tracking-tight">
              Dominic está criando seu app...
            </h1>
            <p className="text-slate-400 text-lg max-w-2xl">
              {status}
            </p>
          </div>
          <div className="bg-primary/5 rounded-2xl border border-primary/20 p-8 flex flex-col gap-8 shadow-2xl shadow-primary/5 max-w-2xl w-full">
            <div className="flex flex-col gap-6">
              {[
                { label: 'Analisando prompt e requisitos', min: 0 },
                { label: 'Planejando arquitetura do sistema', min: 20 },
                { label: 'Projetando interface do usuário (UI)', min: 40 },
                { label: 'Gerando código fonte (React/Tailwind)', min: 60 },
                { label: 'Otimizando performance e SEO', min: 80 },
                { label: 'Finalizando e preparando workspace', min: 95 }
              ].map((step, i) => (
                <div key={i} className="flex items-center gap-4 group">
                  <div className={`size-6 rounded-full flex items-center justify-center transition-all duration-500 ${
                    progress >= step.min + 15 ? 'bg-green-500 text-white' : 
                    progress >= step.min ? 'bg-primary text-white animate-pulse ring-4 ring-primary/20' : 
                    'bg-slate-800 text-slate-600'
                  }`}>
                    {progress >= step.min + 15 ? (
                      <span translate="no" className="material-symbols-outlined notranslate text-sm font-bold">check</span>
                    ) : (
                      <span className="text-[10px] font-bold">{i + 1}</span>
                    )}
                  </div>
                  <span className={`text-sm font-medium transition-colors duration-500 ${
                    progress >= step.min + 15 ? 'text-slate-300' : 
                    progress >= step.min ? 'text-white' : 
                    'text-slate-600'
                  }`}>
                    {step.label}
                  </span>
                  {progress >= step.min && progress < step.min + 15 && (
                    <div className="flex gap-1 ml-auto">
                      <div className="size-1 bg-primary rounded-full animate-bounce"></div>
                      <div className="size-1 bg-primary rounded-full animate-bounce [animation-delay:0.2s]"></div>
                      <div className="size-1 bg-primary rounded-full animate-bounce [animation-delay:0.4s]"></div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="pt-6 border-t border-white/5">
              <div className="flex justify-between items-center mb-3">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Status do Sistema</span>
                <span className="text-xs font-bold text-primary">{progress}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-300 ease-linear" 
                  style={{ width: `${progress}%` }}
                ></div>
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-0 rounded-lg overflow-hidden border border-slate-800 bg-[#0a0a14] shadow-2xl w-full max-w-2xl">
            <div className="bg-slate-800/50 px-4 py-2 flex items-center justify-between">
              <div className="flex gap-1.5">
                <div className="size-2.5 rounded-full bg-red-500/80"></div>
                <div className="size-2.5 rounded-full bg-amber-500/80"></div>
                <div className="size-2.5 rounded-full bg-emerald-500/80"></div>
              </div>
              <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest">system_terminal — agents_log</span>
            </div>
            <div className="p-6 font-mono text-xs md:text-sm text-emerald-500/90 flex flex-col gap-2 min-h-[160px]">
              <div className="flex gap-3 animate-fade-in">
                <span className="text-slate-600">[14:30:01]</span>
                <span className="text-primary font-bold">SYSTEM:</span>
                <span className="text-slate-300">Estruturando fluxo...</span>
              </div>
              <div className="flex gap-3 animate-fade-in" style={{ animationDelay: '1s' }}>
                <span className="text-slate-600">[14:30:05]</span>
                <span className="text-primary font-bold">WRITER:</span>
                <span className="text-slate-300">Gerando componentes...</span>
              </div>
              <div className="flex gap-3 animate-fade-in" style={{ animationDelay: '2s' }}>
                <span className="text-slate-600">[14:30:12]</span>
                <span className="text-primary font-bold">DEV:</span>
                <span className="text-slate-300">Integrando backend...</span>
              </div>
              <div className="flex gap-3 animate-fade-in" style={{ animationDelay: '3s' }}>
                <span className="text-slate-600">[14:30:18]</span>
                <span className="text-emerald-400 font-bold">SYSTEM:</span>
                <span className="text-emerald-400">Otimizando performance...</span>
              </div>
              <div className="flex gap-3 animate-pulse">
                <span className="text-slate-600">[14:30:25]</span>
                <span className="text-primary font-bold">DESIGN:</span>
                <span className="text-slate-100">Renderizando views iniciais...</span>
                <span className="inline-block w-2 h-4 bg-primary animate-pulse ml-1"></span>
              </div>
            </div>
          </div>
        </main>
        <footer className="mt-auto px-6 py-8 border-t border-primary/20 text-center">
          <p className="text-slate-500 text-sm">© 2024 Dominic AI. Todos os direitos reservados.</p>
        </footer>
      </div>
    </div>
  );
}
