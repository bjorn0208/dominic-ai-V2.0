import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { enhancePrompt } from '../services/gemini';
import Logo from '../components/Logo';

const STEPS = [
  { id: 'planning', label: 'Planejamento inicial de tarefas' },
  { id: 'specifying', label: 'Especificando solução' },
  { id: 'configuring', label: 'Configurando projeto' },
  { id: 'implementing', label: 'Implementando solução' },
  { id: 'testing', label: 'Testando solução' },
  { id: 'versioning', label: 'Versionando projeto' },
  { id: 'deploying', label: 'Deployando solução' },
];

export default function Planning() {
  const navigate = useNavigate();
  const { prompt, setPrompt } = useAppContext();
  const [currentStepIndex, setCurrentStepIndex] = useState(0);
  const [isDone, setIsDone] = useState(false);
  const [editedPrompt, setEditedPrompt] = useState(prompt);

  useEffect(() => {
    if (!prompt) {
      navigate('/');
      return;
    }

    const runSteps = async () => {
      // Step 1: Planning
      await new Promise(r => setTimeout(r, 1000));
      setCurrentStepIndex(1);

      // Step 2: Specifying (Enhancing prompt)
      try {
        const enhanced = await enhancePrompt(prompt);
        setEditedPrompt(enhanced);
      } catch (e: any) {
        console.error('Erro ao aprimorar prompt:', e);
        if (e.message === 'GEMINI_AUTH_OR_QUOTA_ERROR') {
          if (window.aistudio?.openSelectKey) {
            await window.aistudio.openSelectKey();
          } else {
            alert('Limite de cota atingido, saldo insuficiente ou erro de chave API na Anthropic. Por favor, verifique sua conta em console.anthropic.com.');
          }
        }
      }
      setCurrentStepIndex(2);

      // Step 3: Configuring
      await new Promise(r => setTimeout(r, 1000));
      setCurrentStepIndex(3);

      // Step 4: Implementing
      await new Promise(r => setTimeout(r, 1500));
      setCurrentStepIndex(4);

      // Step 5: Testing
      await new Promise(r => setTimeout(r, 1000));
      setCurrentStepIndex(5);

      // Step 6: Versioning
      await new Promise(r => setTimeout(r, 800));
      setCurrentStepIndex(6);

      // Step 7: Deploying
      await new Promise(r => setTimeout(r, 1200));
      setCurrentStepIndex(7);
      
      setIsDone(true);
    };
    
    runSteps();
  }, [prompt, navigate]);

  const handleApprove = () => {
    setPrompt(editedPrompt);
    navigate('/loading');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0a] flex flex-col items-center justify-center p-6 font-sans">
      <div className="w-full max-w-md bg-[#141414] border border-white/5 rounded-3xl p-8 shadow-2xl relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 blur-[100px] rounded-full"></div>
        
        <div className="flex items-center gap-4 mb-8">
          <Logo className="size-12" />
          <div>
            <h1 className="text-xl font-bold text-white leading-tight">O time está trabalhando</h1>
            <p className="text-slate-500 text-sm">Construindo seu produto</p>
          </div>
          <button className="ml-auto bg-white/5 hover:bg-white/10 text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-lg border border-white/10 transition-colors">
            Abrir Inspetor
          </button>
        </div>

        <div className="space-y-4 mb-10">
          {STEPS.map((step, index) => {
            const isCompleted = index < currentStepIndex;
            const isActive = index === currentStepIndex;
            
            return (
              <div key={step.id} className="flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className={`size-7 rounded-full flex items-center justify-center transition-all duration-500 ${
                    isCompleted 
                      ? 'bg-green-500/20 text-green-500' 
                      : isActive 
                        ? 'bg-primary/20 text-primary animate-pulse' 
                        : 'bg-white/5 text-slate-600'
                  }`}>
                    {isCompleted ? (
                      <span translate="no" className="material-symbols-outlined notranslate text-base font-bold">check</span>
                    ) : isActive ? (
                      <span translate="no" className="material-symbols-outlined notranslate text-base animate-spin">sync</span>
                    ) : (
                      <div className="size-1.5 bg-current rounded-full"></div>
                    )}
                  </div>
                  <span className={`text-sm font-medium transition-colors duration-500 ${
                    isCompleted ? 'text-green-500' : isActive ? 'text-white' : 'text-slate-500'
                  }`}>
                    {step.label}
                  </span>
                </div>
                {isCompleted && (
                  <span translate="no" className="material-symbols-outlined notranslate text-green-500 text-sm font-bold animate-in fade-in zoom-in duration-500">check</span>
                )}
                {isActive && (
                  <div className="size-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center gap-3 p-4 bg-white/5 rounded-2xl border border-white/5 mb-8">
          <div className="size-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
            <span translate="no" className="material-symbols-outlined notranslate text-lg">grid_view</span>
          </div>
          <span className="text-xs font-medium text-slate-300">Codificando a solução</span>
        </div>

        {isDone && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-700">
            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 mb-6">
              <h2 className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Prompt Final Estruturado</h2>
              <p className="text-xs text-slate-400 line-clamp-3 italic">"{editedPrompt}"</p>
            </div>
            <div className="flex gap-3">
              <button 
                onClick={() => navigate('/')}
                className="flex-1 py-3 rounded-xl bg-white/5 text-white font-bold text-sm hover:bg-white/10 transition-all border border-white/10"
              >
                Refazer
              </button>
              <button 
                onClick={handleApprove}
                className="flex-[2] py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:brightness-110 transition-all flex items-center justify-center gap-2"
              >
                Aprovar e Gerar
                <span translate="no" className="material-symbols-outlined notranslate text-sm">rocket_launch</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
