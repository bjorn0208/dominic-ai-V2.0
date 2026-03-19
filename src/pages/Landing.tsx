import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { enhancePrompt, analyzeImage } from '../services/gemini';
import VoiceChatModal from '../components/VoiceChatModal';
import Logo from '../components/Logo';

const IDEAS = [
  "Um app de delivery de comida...",
  "Uma rede social para pets...",
  "Um dashboard de finanças...",
  "Um sistema de gestão de tarefas..."
];

export default function Landing() {
  const navigate = useNavigate();
  const { prompt, setPrompt } = useAppContext();
  const { user, signInWithGoogle, logout } = useAuth();
  const [showToast, setShowToast] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [showVoiceChat, setShowVoiceChat] = useState(false);
  const [placeholderText, setPlaceholderText] = useState('');
  const [ideaIndex, setIdeaIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let timeout: NodeJS.Timeout;
    const currentIdea = IDEAS[ideaIndex];

    if (isDeleting) {
      if (placeholderText.length > 0) {
        timeout = setTimeout(() => {
          setPlaceholderText(placeholderText.slice(1)); // Apaga de frente para trás
        }, 30);
      } else {
        setIsDeleting(false);
        setIdeaIndex((prev) => (prev + 1) % IDEAS.length);
      }
    } else {
      if (placeholderText.length < currentIdea.length) {
        timeout = setTimeout(() => {
          setPlaceholderText(currentIdea.slice(0, placeholderText.length + 1));
        }, 80);
      } else if (placeholderText.length >= 20) {
        timeout = setTimeout(() => {
          setIsDeleting(true);
        }, 1500);
      }
    }

    return () => clearTimeout(timeout);
  }, [placeholderText, isDeleting, ideaIndex]);

  const handleCreateApp = () => {
    if (!prompt.trim()) return;
    navigate('/planning');
  };

  const handleEnhancePrompt = async () => {
    if (!prompt.trim() || isEnhancing) return;
    setIsEnhancing(true);
    try {
      const enhanced = await enhancePrompt(prompt);
      setPrompt(enhanced);
    } catch (error: any) {
      if (error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR') {
        if (window.aistudio?.openSelectKey) {
          await window.aistudio.openSelectKey();
        } else {
          alert('Limite de cota atingido ou erro de chave API. Por favor, verifique sua chave Anthropic.');
        }
      } else {
        console.error(error);
        handleComingSoon(); // Show toast on error for now
      }
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleComingSoon = () => {
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const reader = new FileReader();
      reader.onloadend = async () => {
        const base64Data = (reader.result as string).split(',')[1];
        const enhanced = await analyzeImage(base64Data, file.type, prompt);
        setPrompt(enhanced);
      };
      reader.readAsDataURL(file);
    } catch (error) {
      console.error('Error uploading image:', error);
      alert('Erro ao analisar a imagem.');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-x-hidden bg-[#0a0a0c]">
      {showToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[60] animate-in slide-in-from-top duration-300">
          <div className="bg-primary/90 backdrop-blur-md border border-white/10 px-6 py-3 rounded-full shadow-2xl flex items-center gap-3">
            <span translate="no" className="material-symbols-outlined notranslate text-white text-sm">schedule</span>
            <span className="text-sm font-bold text-white">Funcionalidade em breve!</span>
          </div>
        </div>
      )}
      
      <header className="flex items-center justify-between px-6 py-4 lg:px-12 z-50">
        <div className="flex items-center gap-2 cursor-pointer" onClick={() => navigate('/')}>
          <Logo className="size-8" />
          <h2 className="text-white text-2xl font-bold tracking-tight">Dominic</h2>
        </div>

        <nav className="hidden md:flex items-center gap-10">
          <button 
            onClick={() => navigate('/gallery')}
            className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#4F46E5] to-[#9333EA] hover:opacity-80 transition-all"
          >
            Projetos
          </button>
          <button 
            onClick={() => navigate('/templates')}
            className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#4F46E5] to-[#9333EA] hover:opacity-80 transition-all"
          >
            Templates
          </button>
        </nav>

        <div className="flex items-center gap-4">
          {user ? (
            <div className="flex items-center gap-3 bg-white/5 border border-white/10 rounded-full pl-4 pr-1 py-1">
              <button 
                onClick={() => navigate('/organization')}
                className="flex items-center gap-2 hover:opacity-80 transition-all"
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm text-primary">person</span>
                <span className="text-xs font-bold bg-clip-text text-transparent bg-gradient-to-r from-[#4F46E5] to-[#9333EA] max-w-[120px] truncate uppercase tracking-wider">
                  Org de {user.displayName?.split(' ')[0]}
                </span>
              </button>
              <div className="relative group">
                <img 
                  src={user.photoURL || ''} 
                  alt="Profile" 
                  className="size-8 rounded-full border border-white/10 cursor-pointer"
                  referrerPolicy="no-referrer"
                />
                <div className="absolute right-0 top-full mt-2 w-48 bg-slate-900 border border-white/10 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all">
                  <div className="p-3 border-b border-white/10">
                    <p className="text-sm text-white font-medium truncate">{user.displayName}</p>
                    <p className="text-xs text-slate-400 truncate">{user.email}</p>
                  </div>
                  <button 
                    onClick={logout}
                    className="w-full text-left px-4 py-3 text-sm text-red-400 hover:bg-white/5 transition-colors flex items-center gap-2 rounded-b-xl"
                  >
                    <span translate="no" className="material-symbols-outlined notranslate text-sm">logout</span>
                    Sair
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <button 
              onClick={signInWithGoogle}
              className="flex items-center gap-2 bg-primary hover:bg-primary/90 text-white px-6 py-2 rounded-full text-sm font-medium transition-colors"
            >
              Entrar
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-12 lg:py-16 relative">
        <div className="w-full max-w-5xl flex flex-col items-center text-center space-y-8 relative z-10">
          
          <div className="flex flex-col items-center gap-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1a1a1e] border border-white/5 text-slate-300 text-[13px] font-medium">
              <span translate="no" className="material-symbols-outlined notranslate text-sm text-primary">auto_awesome</span>
              Agora com Claude 3.5 Sonnet!
            </div>
            
            <h1 className="text-white text-5xl lg:text-8xl font-bold tracking-tight leading-[1.1] max-w-6xl">
              Dominic IA. <br /> Sem créditos. Sem Limites
            </h1>
            
            <p className="text-slate-400 text-lg lg:text-xl max-w-2xl leading-relaxed">
              Não há limite de créditos pois não há créditos.
            </p>
          </div>

          <div className="w-full max-w-5xl mt-4">
            <div className="bg-[#111114] border border-white/10 rounded-[32px] p-5 shadow-2xl flex flex-col gap-3">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleCreateApp();
                  }
                }}
                className="w-full min-h-[60px] bg-transparent border-none focus:ring-0 text-xl text-slate-200 placeholder:text-slate-600 p-2 custom-scrollbar resize-none outline-none"
                placeholder={placeholderText || "Peça para o Dominic criar um..."}
              ></textarea>
              
              <div className="flex items-center justify-between">
                <div className="flex gap-3">
                  <input 
                    type="file" 
                    accept="image/*" 
                    ref={fileInputRef} 
                    className="hidden" 
                    onChange={handleImageUpload} 
                  />
                  <button 
                    onClick={() => fileInputRef.current?.click()} 
                    disabled={isUploading}
                    className="size-10 flex items-center justify-center rounded-full border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 transition-all disabled:opacity-50"
                  >
                    <span translate="no" className="material-symbols-outlined notranslate text-xl">{isUploading ? 'hourglass_empty' : 'add'}</span>
                  </button>
                  <button 
                    onClick={() => setShowVoiceChat(true)} 
                    className="size-10 flex items-center justify-center rounded-full border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 transition-all"
                  >
                    <span translate="no" className="material-symbols-outlined notranslate text-xl">mic</span>
                  </button>
                  <button 
                    onClick={handleEnhancePrompt}
                    disabled={!prompt.trim() || isEnhancing}
                    className="size-10 flex items-center justify-center rounded-full border border-white/10 text-slate-400 hover:text-primary hover:bg-primary/5 transition-all disabled:opacity-50"
                  >
                    <span translate="no" className="material-symbols-outlined notranslate text-xl">{isEnhancing ? 'hourglass_empty' : 'magic_button'}</span>
                  </button>
                </div>

                <button 
                  onClick={handleCreateApp}
                  disabled={!prompt.trim()}
                  className="size-10 flex items-center justify-center rounded-full bg-primary text-white hover:bg-primary/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-primary/20"
                >
                  <span translate="no" className="material-symbols-outlined notranslate text-xl">send</span>
                </button>
              </div>
            </div>

            <div className="mt-12 flex flex-col items-center gap-2">
              <div className="flex items-center justify-center gap-2 text-slate-600 text-[13px] font-medium">
                <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10">Enter</span>
                <span>enviar</span>
                <span className="mx-2">•</span>
                <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10">Shift + Enter</span>
                <span>nova linha</span>
              </div>
            </div>
          </div>

          <div className="pt-12">
            <span className="text-slate-700 text-[11px] font-bold uppercase tracking-[0.3em]">Workspace</span>
          </div>
        </div>
      </main>
      <footer className="py-8 px-6 text-center">
        <p className="text-slate-700 text-[11px] tracking-[0.2em] uppercase">
          © 2024 Dominic — O futuro do desenvolvimento é autônomo.
        </p>
      </footer>

      {showVoiceChat && (
        <VoiceChatModal 
          onClose={() => setShowVoiceChat(false)}
          onComplete={(finalPrompt) => {
            setPrompt(finalPrompt);
            setShowVoiceChat(false);
          }}
        />
      )}
    </div>
  );
}
