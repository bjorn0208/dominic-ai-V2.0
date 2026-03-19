import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { doc, updateDoc, serverTimestamp, collection, addDoc, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { modifyAppCode, consultApp, analyzeBugs, enhancePrompt } from '../services/gemini';
import { isSupabaseConfigured } from '../lib/supabase';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';
import { exportToGithub } from '../services/github';
import Logo from '../components/Logo';

interface Version {
  id: string;
  code: string;
  createdAt: any;
  message: string;
}

export default function Workspace() {
  const navigate = useNavigate();
  const { generatedCode, setGeneratedCode, chatHistory, setChatHistory, currentProjectId } = useAppContext();
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState<'code' | 'preview'>('preview');
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [chatWidth, setChatWidth] = useState(380);
  const [isResizing, setIsResizing] = useState(false);
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [githubToken, setGithubToken] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [githubRepoUrl, setGithubRepoUrl] = useState('');
  const [showGithubSuccess, setShowGithubSuccess] = useState(false);
  const [showDeploySuccess, setShowDeploySuccess] = useState(false);
  const [showSupabaseModal, setShowSupabaseModal] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [isModifying, setIsModifying] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isConsulting, setIsConsulting] = useState(false);
  const [selectedModel, setSelectedModel] = useState<'openai' | 'claude'>('claude');
  const [chatMode, setChatMode] = useState<'modify' | 'consult'>('modify');
  const [versions, setVersions] = useState<Version[]>([]);
  const [isRestoring, setIsRestoring] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const newWidth = Math.max(300, Math.min(e.clientX, 800));
      setChatWidth(newWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  useEffect(() => {
    if (!generatedCode) {
      navigate('/');
    }
  }, [generatedCode, navigate]);

  useEffect(() => {
    if (viewMode === 'preview' && iframeRef.current && generatedCode) {
      const iframe = iframeRef.current;
      const document = iframe.contentDocument || iframe.contentWindow?.document;
      if (document) {
        document.open();
        document.write(generatedCode);
        document.close();
      }
    }
  }, [viewMode, generatedCode]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  useEffect(() => {
    const fetchVersions = async () => {
      if (user && currentProjectId) {
        try {
          const versionsRef = collection(db, 'projects', currentProjectId, 'versions');
          const q = query(versionsRef, orderBy('createdAt', 'desc'));
          const querySnapshot = await getDocs(q);
          const versionsData = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          })) as Version[];
          setVersions(versionsData);
        } catch (error) {
          console.error('Error fetching versions:', error);
        }
      }
    };
    fetchVersions();
  }, [user, currentProjectId]);

  const handleModifyApp = async () => {
    if (!chatInput.trim() || isModifying || isConsulting) return;
    
    const userMessage = chatInput;
    setChatInput('');
    setChatHistory(prev => [...prev, { role: 'user', content: userMessage }]);

    if (chatMode === 'consult') {
      setIsConsulting(true);
      try {
        const response = await consultApp(generatedCode, userMessage);
        setChatHistory(prev => [...prev, { role: 'ai', content: response }]);
      } catch (error: any) {
        console.error(error);
        const errorMessage = error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR' 
          ? 'Seu saldo de créditos na Anthropic acabou ou a cota foi atingida. Verifique console.anthropic.com.'
          : 'Ocorreu um erro ao consultar. Tente novamente.';
        setChatHistory(prev => [...prev, { role: 'ai', content: errorMessage }]);
      } finally {
        setIsConsulting(false);
      }
      return;
    }

    setIsModifying(true);

    try {
      const result = await modifyAppCode(generatedCode, userMessage, selectedModel);
      setGeneratedCode(result.code);
      setChatHistory(prev => [...prev, { role: 'ai', content: result.summary }]);

      if (user && currentProjectId) {
        try {
          await updateDoc(doc(db, 'projects', currentProjectId), {
            code: result.code,
            updatedAt: serverTimestamp()
          });
          
          // Save version
          const versionRef = await addDoc(collection(db, 'projects', currentProjectId, 'versions'), {
            code: result.code,
            message: userMessage,
            createdAt: serverTimestamp()
          });
          
          setVersions(prev => [{
            id: versionRef.id,
            code: result.code,
            message: userMessage,
            createdAt: new Date()
          }, ...prev]);
        } catch (error) {
          console.error('Error updating project:', error);
        }
      }

    } catch (error: any) {
      console.error(error);
      const errorMessage = error.message === 'GEMINI_AUTH_OR_QUOTA_ERROR' 
        ? 'Seu saldo de créditos na Anthropic acabou ou a cota foi atingida. Por favor, verifique sua conta em console.anthropic.com.'
        : 'Ocorreu um erro ao modificar o código. Tente novamente.';
      setChatHistory(prev => [...prev, { role: 'ai', content: errorMessage }]);
    } finally {
      setIsModifying(false);
    }
  };

  const handleGithubExport = () => {
    setShowGithubModal(true);
  };

  const handleRestoreVersion = async (version: Version) => {
    if (isRestoring || !user || !currentProjectId) return;
    setIsRestoring(true);
    try {
      setGeneratedCode(version.code);
      await updateDoc(doc(db, 'projects', currentProjectId), {
        code: version.code,
        updatedAt: serverTimestamp()
      });
      setChatHistory(prev => [...prev, { role: 'ai', content: `Versão restaurada: "${version.message}"` }]);
    } catch (error) {
      console.error('Error restoring version:', error);
    } finally {
      setIsRestoring(false);
    }
  };

  const confirmGithubExport = async () => {
    if (!githubToken.trim()) return;
    setIsExporting(true);
    try {
      const repoName = `dominic-app-${Date.now()}`;
      const url = await exportToGithub(githubToken, repoName, generatedCode);
      setGithubRepoUrl(url);
      setShowGithubModal(false);
      setShowGithubSuccess(true);
      setTimeout(() => setShowGithubSuccess(false), 5000);
    } catch (error) {
      console.error('Export failed:', error);
      alert('Falha ao exportar para o GitHub. Verifique seu token e tente novamente.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleOpenNewWindow = () => {
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(generatedCode);
      win.document.close();
    }
  };

  const handleDeploy = () => {
    window.open('https://vercel.com/new', '_blank');
  };

  const handleEnhancePromptClick = async () => {
    if (!chatInput.trim() || isEnhancing) return;
    setIsEnhancing(true);
    try {
      const enhanced = await enhancePrompt(chatInput);
      setChatInput(enhanced);
    } catch (error) {
      console.error(error);
    } finally {
      setIsEnhancing(false);
    }
  };

  const handleAnalyzeBugs = async () => {
    if (isModifying || isConsulting) return;
    setIsConsulting(true);
    setChatHistory(prev => [...prev, { role: 'user', content: 'Analise o código em busca de bugs.' }]);
    try {
      const response = await analyzeBugs(generatedCode);
      setChatHistory(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error) {
      console.error(error);
      setChatHistory(prev => [...prev, { role: 'ai', content: 'Erro ao analisar bugs.' }]);
    } finally {
      setIsConsulting(false);
    }
  };

  return (
    <div className="flex flex-col h-screen bg-background-dark text-slate-100 overflow-hidden">
      {/* Header */}
      <header className="flex items-center justify-between border-b border-white/5 bg-background-dark px-6 h-16 shrink-0 z-50">
        <div className="flex items-center gap-4">
          <Logo className="size-8 cursor-pointer" onClick={() => navigate('/')} />
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <h2 className="text-white text-base font-bold tracking-tight italic font-display">Dominic IA</h2>
              <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-green-500/10 text-green-400 text-[10px] font-bold uppercase tracking-wider">
                <span className="size-1.5 rounded-full bg-green-500 animate-pulse"></span>
                Online
              </span>
            </div>
            <p className="text-slate-500 text-[10px] font-medium">App Gerado • v1.0.4</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="relative group mr-2">
            <button className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10 transition-all text-xs font-bold cursor-pointer">
              <span translate="no" className="material-symbols-outlined notranslate text-sm">history</span>
              Versões
              <span translate="no" className="material-symbols-outlined notranslate text-sm">expand_more</span>
            </button>
            <div className="absolute right-0 top-full mt-2 w-64 bg-slate-900 border border-white/10 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50 max-h-96 overflow-y-auto code-scrollbar">
              <div className="p-2 flex flex-col gap-1">
                <div className="text-left px-3 py-2 text-xs text-white bg-white/10 rounded-lg flex items-center justify-between">
                  <span className="font-bold">Versão Atual</span>
                  <span className="text-[10px] text-slate-400">Agora</span>
                </div>
                {versions.map((v, idx) => (
                  <button 
                    key={v.id}
                    onClick={() => handleRestoreVersion(v)}
                    disabled={isRestoring}
                    className="text-left px-3 py-2 text-xs text-slate-400 hover:bg-white/5 hover:text-white rounded-lg transition-colors flex flex-col gap-1 group/btn"
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-medium truncate max-w-[140px]">{v.message}</span>
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {v.createdAt?.toDate ? v.createdAt.toDate().toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : '...'}
                      </span>
                    </div>
                    <span className="text-[10px] text-primary opacity-0 group-hover/btn:opacity-100 transition-opacity">Restaurar versão</span>
                  </button>
                ))}
                {versions.length === 0 && (
                  <div className="px-3 py-2 text-xs text-slate-500 text-center">Nenhuma versão anterior</div>
                )}
              </div>
            </div>
          </div>
          <button 
            onClick={handleGithubExport}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10 transition-all text-xs font-bold cursor-pointer"
          >
            <img alt="GitHub" className="size-4 invert opacity-80" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAAbl-SoGtrOEi_OimDao7adD03C9sHCmPjkd4p3adepDiVeYv15DRcq1JSCjwUUF1UWImgoGAFvHEbPBe63Cj8F0sF7flzxfOK_Z4QdYcw2FYmujvkt_aRTvz4aElDKS25SzzzEW1XNludmZSXPwlX-sk7qjzup5XCJQig95eTswdOTGkXHZ24Jqben8lrqdQlDDaBiyp0IaM7jxczE6PYlIaLNaQMZVcKUy5NQfQ9d_3_tGtxdeUyfE5VT8KQtxorJpVTdd81gaM1" />
            Exportar para GitHub
          </button>
          <button 
            onClick={() => window.open('https://x.com/i/grok', '_blank')}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 hover:bg-blue-500/20 transition-all text-xs font-bold cursor-pointer"
          >
            <span translate="no" className="material-symbols-outlined notranslate text-sm">memory</span>
            Melhorar código com Grok
          </button>
          <button 
            onClick={handleAnalyzeBugs}
            disabled={isConsulting || isModifying}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-orange-500/10 text-orange-400 border border-orange-500/20 hover:bg-orange-500/20 transition-all text-xs font-bold cursor-pointer disabled:opacity-50"
          >
            <span translate="no" className="material-symbols-outlined notranslate text-sm">bug_report</span>
            Analisar Bugs
          </button>
          <button 
            onClick={() => setShowSupabaseModal(true)}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg border transition-all text-xs font-bold cursor-pointer ${
              isSupabaseConfigured 
                ? 'bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20' 
                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
            }`}
          >
            <span translate="no" className="material-symbols-outlined notranslate text-sm">database</span>
            {isSupabaseConfigured ? 'Supabase Conectado' : 'Conectar Supabase'}
          </button>
          <div className="h-6 w-[1px] bg-white/10 mx-1"></div>
          <button 
            onClick={handleDeploy}
            className="flex items-center gap-2 px-5 py-2 rounded-lg bg-primary text-white font-bold text-xs shadow-lg shadow-primary/30 hover:brightness-110 transition-all cursor-pointer"
          >
            <span translate="no" className="material-symbols-outlined notranslate text-sm">rocket_launch</span>
            Publicar
          </button>
          <div className="size-8 rounded-full border border-white/10 overflow-hidden ml-2 ring-2 ring-primary/20">
            <img className="size-full object-cover" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAJlOpyNNfMvdLf0DDg6kTXqGE__kVD0TgwV-4s7MR--WEJJxQ-P-X9LzLtG0lk01AY6dOAKXejWou4xlOgggM_YO5CxNhwMUBhQbCSvShZidTj5YCvX0HP4t-b8QRwDv1J94ZiSnsB7KZK3xdqr27xNmnJbG5vFfQf9lLR0zVwSrXgxWau__MUpnqfrGNC4LqAmAeOHHlhYz4RJ0MwMyAPWDL1qcvd24P8hAiMrDc6F0zyLON8yeEL894vTTho16GKXwzbfOy3-B-r" alt="User" />
          </div>
        </div>
      </header>

      <main className="flex-1 flex overflow-hidden">
        {/* Left Sidebar: AI Chat */}
        <aside style={{ width: chatWidth }} className="border-r border-white/5 bg-sidebar-dark flex flex-col shrink-0 relative">
          <div className="p-4 flex flex-col gap-3 border-b border-white/5">
            <div className="flex items-center gap-3">
              <div className="size-8 rounded-lg bg-primary/20 text-primary flex items-center justify-center">
                <span translate="no" className="material-symbols-outlined notranslate text-lg">forum</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Dominic Chat</h3>
                <p className="text-[10px] text-slate-500 font-medium">Sempre ativo</p>
              </div>
            </div>
            <div className="flex bg-white/5 p-1 rounded-lg border border-white/10">
              <button 
                onClick={() => setChatMode('modify')}
                className={`flex-1 px-3 py-1.5 text-[10px] font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  chatMode === 'modify' 
                    ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-purple-500/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">auto_fix_high</span>
                Modificar
              </button>
              <button 
                onClick={() => setChatMode('consult')}
                className={`flex-1 px-3 py-1.5 text-[10px] font-bold rounded-md transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  chatMode === 'consult' 
                    ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-lg shadow-purple-500/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">help</span>
                Consultar
              </button>
            </div>

            {/* Model Selector */}
            <div className="flex bg-white/5 p-1 rounded-lg border border-white/10 mt-2">
              <button 
                onClick={() => setSelectedModel('openai')}
                className={`flex-1 px-2 py-1 text-[9px] font-bold rounded-md transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  selectedModel === 'openai' 
                    ? 'bg-white/10 text-white' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                OpenAI
              </button>
              <button 
                onClick={() => setSelectedModel('claude')}
                className={`flex-1 px-2 py-1 text-[9px] font-bold rounded-md transition-all flex items-center justify-center gap-1 cursor-pointer ${
                  selectedModel === 'claude' 
                    ? 'bg-white/10 text-white' 
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Claude 3.5
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-6 code-scrollbar">
            {chatHistory.map((msg, idx) => (
              <div key={idx} className={`flex flex-col gap-3 ${msg.role === 'user' ? 'items-end' : ''}`}>
                <div className="flex items-center gap-2">
                  {msg.role === 'ai' ? (
                    <>
                      <div className="size-6 rounded-full bg-primary flex items-center justify-center text-[10px] text-white font-bold">D</div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Dominic Chat</span>
                    </>
                  ) : (
                    <>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Você</span>
                      <div className="size-6 rounded-full bg-slate-700 flex items-center justify-center text-[10px] text-white">U</div>
                    </>
                  )}
                </div>
                <div className={`${msg.role === 'ai' ? 'bg-white/5 border-white/5 rounded-tl-none' : 'bg-primary/10 border-primary/20 rounded-tr-none'} border p-4 rounded-2xl text-sm text-slate-300 leading-relaxed whitespace-pre-wrap`}>
                  {msg.content}
                </div>
              </div>
            ))}
            {isModifying && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <div className="size-6 rounded-full bg-primary flex items-center justify-center text-[10px] text-white font-bold animate-pulse">D</div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Dominic Chat</span>
                </div>
                <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-tl-none text-sm text-slate-300 leading-relaxed flex items-center gap-2">
                  <span translate="no" className="material-symbols-outlined notranslate animate-spin text-sm">sync</span>
                  Modificando código...
                </div>
              </div>
            )}
            {isConsulting && (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2">
                  <div className="size-6 rounded-full bg-primary flex items-center justify-center text-[10px] text-white font-bold animate-pulse">D</div>
                  <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tight">Dominic Chat</span>
                </div>
                <div className="bg-white/5 border border-white/5 p-4 rounded-2xl rounded-tl-none text-sm text-slate-300 leading-relaxed flex items-center gap-2">
                  <span translate="no" className="material-symbols-outlined notranslate animate-spin text-sm">sync</span>
                  Analisando...
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
          {/* Chat Input Area */}
          <div className="p-4 border-t border-white/5 bg-background-dark/30">
            <div className="relative group">
              <textarea 
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isModifying && !isConsulting && chatInput.trim()) {
                      handleModifyApp();
                    }
                  }
                }}
                className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-xs text-white placeholder:text-slate-600 focus:ring-1 focus:ring-primary focus:border-primary resize-none h-28 code-scrollbar transition-all outline-none" 
                placeholder={chatMode === 'modify' ? "Mude o design, adicione login..." : "Faça uma pergunta sobre o código..."}
              ></textarea>
              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  onClick={handleEnhancePromptClick}
                  disabled={isEnhancing || !chatInput.trim()}
                  className="flex items-center gap-1 px-2 py-1 rounded bg-purple-500/20 text-purple-400 hover:bg-purple-500/30 transition-colors text-[10px] font-bold cursor-pointer disabled:opacity-50"
                  title="Melhorar Prompt"
                >
                  <span translate="no" className={`material-symbols-outlined notranslate text-[12px] ${isEnhancing ? 'animate-spin' : ''}`}>
                    {isEnhancing ? 'sync' : 'auto_awesome'}
                  </span>
                  Melhorar Prompt
                </button>
                <span className="text-[10px] text-slate-500 font-medium ml-2">Enter para enviar</span>
              </div>
            </div>
            <button 
              onClick={handleModifyApp}
              disabled={isModifying || isConsulting || !chatInput.trim()}
              className={`w-full mt-3 py-3 rounded-xl text-white font-bold text-xs shadow-lg transition-all flex items-center justify-center gap-2 group cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${chatMode === 'modify' ? 'bg-primary shadow-primary/20 hover:brightness-110' : 'bg-purple-600 shadow-purple-600/20 hover:brightness-110'}`}
            >
              <span translate="no" className={`material-symbols-outlined notranslate text-sm ${(isModifying || isConsulting) ? 'animate-spin' : 'group-hover:rotate-12 transition-transform'}`}>
                {(isModifying || isConsulting) ? 'sync' : (chatMode === 'modify' ? 'auto_fix_high' : 'send')}
              </span>
              {(isModifying || isConsulting) ? 'Processando...' : (chatMode === 'modify' ? 'Aplicar Mudanças' : 'Enviar Pergunta')}
            </button>
          </div>
          {/* Resizer handle */}
          <div 
            className="absolute right-0 top-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/50 transition-colors z-10"
            onMouseDown={() => setIsResizing(true)}
          />
        </aside>

        {/* Central Area: Editor/Preview */}
        <section className="flex-1 flex flex-col bg-[#050505] overflow-hidden relative">
          {/* View Mode Tabs & Controls */}
          <div className="flex items-center justify-between border-b border-white/5 bg-background-dark/50 p-2 shrink-0">
            <div className="flex bg-white/5 p-1 rounded-lg border border-white/10">
              <button 
                onClick={() => setPreviewDevice('desktop')}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-2 cursor-pointer ${
                  previewDevice === 'desktop' 
                    ? 'bg-white/10 text-white' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">desktop_windows</span>
                Web
              </button>
              <button 
                onClick={() => setPreviewDevice('mobile')}
                className={`px-3 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-2 cursor-pointer ${
                  previewDevice === 'mobile' 
                    ? 'bg-white/10 text-white' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">smartphone</span>
                App
              </button>
            </div>

            <div className="flex bg-white/5 p-1 rounded-lg border border-white/10">
              <button 
                onClick={() => setViewMode('code')}
                className={`px-4 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-2 cursor-pointer ${
                  viewMode === 'code' 
                    ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">terminal</span>
                Código
              </button>
              <button 
                onClick={() => setViewMode('preview')}
                className={`px-4 py-1.5 text-[11px] font-bold rounded-md transition-all flex items-center gap-2 cursor-pointer ${
                  viewMode === 'preview' 
                    ? 'bg-primary text-white shadow-lg shadow-primary/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">visibility</span>
                Visualização
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={handleOpenNewWindow}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/5 text-slate-300 border border-white/10 hover:bg-white/10 transition-all text-[11px] font-bold cursor-pointer"
              >
                <span translate="no" className="material-symbols-outlined notranslate text-sm">open_in_new</span>
                Tela Cheia
              </button>
            </div>
          </div>

          {/* Editor Surface */}
          {viewMode === 'code' && (
            <div className="flex-1 overflow-auto code-scrollbar bg-[#1E1E1E]">
              <SyntaxHighlighter
                language="html"
                style={vscDarkPlus}
                customStyle={{
                  margin: 0,
                  padding: '2rem',
                  background: 'transparent',
                  fontSize: '13px',
                  lineHeight: '1.5',
                }}
                wrapLines={true}
              >
                {generatedCode || '<!-- Código será gerado aqui -->'}
              </SyntaxHighlighter>
            </div>
          )}

          {/* Real-time Preview Container */}
          {viewMode === 'preview' && (
            <div className="flex-1 overflow-hidden bg-slate-900 flex flex-col items-center justify-center p-4">
              <div className={`flex flex-col bg-white rounded-xl shadow-2xl overflow-hidden transition-all duration-300 ${previewDevice === 'mobile' ? 'w-[375px] h-[812px]' : 'w-full h-full'}`}>
                <div className="flex items-center justify-between px-4 py-2 bg-slate-100 border-b border-slate-200 shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <div className="size-2.5 rounded-full bg-red-400"></div>
                      <div className="size-2.5 rounded-full bg-yellow-400"></div>
                      <div className="size-2.5 rounded-full bg-green-400"></div>
                    </div>
                  </div>
                  <div className="flex-1 mx-4 px-3 py-1 bg-white rounded-md border border-slate-200 text-[10px] text-slate-500 font-mono text-center truncate">
                    https://app.dominicia.app/preview
                  </div>
                  <button className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer" onClick={() => {
                    if (iframeRef.current) {
                      iframeRef.current.src = iframeRef.current.src;
                    }
                  }}>
                    <span translate="no" className="material-symbols-outlined notranslate text-sm">refresh</span>
                  </button>
                </div>
                <div className="flex-1 bg-white relative">
                  <iframe 
                    ref={iframeRef}
                    title="Preview"
                    className="absolute inset-0 w-full h-full border-none bg-white"
                    sandbox="allow-scripts allow-same-origin"
                  />
                </div>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* GitHub Modal */}
      {showGithubModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setShowGithubModal(false)}></div>
          <div className="relative bg-panel-dark border border-white/10 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-white/10 flex items-center justify-center">
                  <img alt="GitHub" className="size-5 invert" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAAbl-SoGtrOEi_OimDao7adD03C9sHCmPjkd4p3adepDiVeYv15DRcq1JSCjwUUF1UWImgoGAFvHEbPBe63Cj8F0sF7flzxfOK_Z4QdYcw2FYmujvkt_aRTvz4aElDKS25SzzzEW1XNludmZSXPwlX-sk7qjzup5XCJQig95eTswdOTGkXHZ24Jqben8lrqdQlDDaBiyp0IaM7jxczE6PYlIaLNaQMZVcKUy5NQfQ9d_3_tGtxdeUyfE5VT8KQtxorJpVTdd81gaM1" />
                </div>
                <div>
                  <h3 className="font-bold text-lg text-white">Exportar para GitHub</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Integração Real</p>
                </div>
              </div>
              <button className="text-slate-500 hover:text-white transition-colors cursor-pointer" onClick={() => setShowGithubModal(false)}>
                <span translate="no" className="material-symbols-outlined notranslate">close</span>
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-300">
                Para anexar todas as pastas e códigos do seu app em um novo repositório, insira seu Personal Access Token do GitHub.
              </p>
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-400 uppercase tracking-wider">GitHub Token (Classic ou Fine-grained)</label>
                <input 
                  type="password" 
                  value={githubToken}
                  onChange={(e) => setGithubToken(e.target.value)}
                  placeholder="ghp_xxxxxxxxxxxx"
                  className="w-full bg-black/50 border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:border-primary focus:ring-1 focus:ring-primary outline-none transition-all"
                />
              </div>
              <button 
                onClick={confirmGithubExport}
                disabled={!githubToken.trim() || isExporting}
                className="w-full py-3 rounded-xl bg-primary text-white font-bold text-sm shadow-lg shadow-primary/20 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed transition-all mt-4 flex items-center justify-center gap-2"
              >
                {isExporting ? (
                  <>
                    <span translate="no" className="material-symbols-outlined notranslate animate-spin text-sm">sync</span>
                    Exportando...
                  </>
                ) : (
                  'Criar Repositório e Enviar Código'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification Overlays */}
      {showGithubSuccess && (
        <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-top duration-300">
          <div className="bg-panel-dark border border-white/10 p-4 rounded-xl shadow-2xl flex items-center gap-4 max-w-sm">
            <div className="size-10 rounded-full bg-white/10 flex items-center justify-center shrink-0">
              <img alt="GitHub" className="size-5 invert" src="https://lh3.googleusercontent.com/aida-public/AB6AXuAAbl-SoGtrOEi_OimDao7adD03C9sHCmPjkd4p3adepDiVeYv15DRcq1JSCjwUUF1UWImgoGAFvHEbPBe63Cj8F0sF7flzxfOK_Z4QdYcw2FYmujvkt_aRTvz4aElDKS25SzzzEW1XNludmZSXPwlX-sk7qjzup5XCJQig95eTswdOTGkXHZ24Jqben8lrqdQlDDaBiyp0IaM7jxczE6PYlIaLNaQMZVcKUy5NQfQ9d_3_tGtxdeUyfE5VT8KQtxorJpVTdd81gaM1" />
            </div>
            <div>
              <p className="text-sm font-bold text-white">Exportação Concluída</p>
              <a href={githubRepoUrl} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline mt-0.5 block">Ver repositório no GitHub</a>
            </div>
            <button className="text-slate-500 hover:text-white cursor-pointer" onClick={() => setShowGithubSuccess(false)}>
              <span translate="no" className="material-symbols-outlined notranslate text-sm">close</span>
            </button>
          </div>
        </div>
      )}

      {showDeploySuccess && (
        <div className="fixed top-6 right-6 z-[100] animate-in slide-in-from-top duration-300">
          <div className="bg-primary/95 backdrop-blur-md p-5 rounded-xl shadow-2xl flex items-center gap-4 max-w-sm border border-white/10">
            <div className="size-10 rounded-full bg-white/20 flex items-center justify-center shrink-0 text-white">
              <span translate="no" className="material-symbols-outlined notranslate">celebration</span>
            </div>
            <div>
              <p className="text-sm font-bold text-white">Seu app está no ar 🚀</p>
              <a className="text-xs text-white/80 hover:text-white underline font-medium" href="https://meuapp.dominicia.app" target="_blank" rel="noreferrer">https://meuapp.dominicia.app</a>
            </div>
            <button className="text-white/60 hover:text-white cursor-pointer" onClick={() => setShowDeploySuccess(false)}>
              <span translate="no" className="material-symbols-outlined notranslate text-sm">close</span>
            </button>
          </div>
        </div>
      )}

      {/* Supabase Modal */}
      {showSupabaseModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/90 backdrop-blur-sm" onClick={() => setShowSupabaseModal(false)}></div>
          <div className="relative bg-panel-dark border border-white/10 w-full max-w-md rounded-2xl shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-white/5 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="size-9 rounded-xl bg-green-500/20 text-green-400 flex items-center justify-center">
                  <span translate="no" className="material-symbols-outlined notranslate">database</span>
                </div>
                <div>
                  <h3 className="font-bold text-lg text-white">Supabase Setup</h3>
                  <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Configuração do Banco</p>
                </div>
              </div>
              <button className="text-slate-500 hover:text-white transition-colors cursor-pointer" onClick={() => setShowSupabaseModal(false)}>
                <span translate="no" className="material-symbols-outlined notranslate">close</span>
              </button>
            </div>
            <div className="p-6 space-y-5">
              {isSupabaseConfigured ? (
                <div className="bg-green-500/10 p-5 rounded-2xl border border-green-500/20 flex flex-col items-center gap-4 text-center">
                  <div className="size-16 rounded-full bg-green-500/20 text-green-400 flex items-center justify-center">
                    <span translate="no" className="material-symbols-outlined notranslate text-4xl">check_circle</span>
                  </div>
                  <div>
                    <h4 className="text-white font-bold">Supabase Ativo</h4>
                    <p className="text-xs text-slate-400 mt-1">Sua plataforma já está integrada com o banco de dados Supabase via variáveis de ambiente.</p>
                  </div>
                  <div className="w-full bg-black/30 p-3 rounded-lg text-left">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 uppercase font-bold tracking-widest mb-1">
                      <span>Status do Banco</span>
                      <span className="text-green-400">Online</span>
                    </div>
                    <div className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full w-full bg-green-500"></div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">SUPABASE_URL</label>
                    <input className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none" placeholder="https://xyz.supabase.co" type="text" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">SUPABASE_ANON_KEY</label>
                    <input className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-sm text-white focus:ring-1 focus:ring-green-500 focus:border-green-500 outline-none" placeholder="eyJh..." type="password" />
                  </div>
                </>
              )}
              <div className="bg-green-500/5 p-4 rounded-xl border border-green-500/10 text-[11px] text-green-400/80 leading-relaxed flex gap-3">
                <span translate="no" className="material-symbols-outlined notranslate text-sm">info</span>
                {isSupabaseConfigured 
                  ? "O Dominic agora pode usar o Supabase para salvar dados reais nos aplicativos que ele gera para você."
                  : "Estes valores serão salvos com segurança e usados para sincronizar suas tabelas e autenticação."}
              </div>
            </div>
            <div className="p-6 bg-white/5 flex justify-end gap-3">
              <button className="px-5 py-2.5 text-xs font-bold text-slate-400 hover:text-white transition-colors cursor-pointer" onClick={() => setShowSupabaseModal(false)}>
                {isSupabaseConfigured ? 'Fechar' : 'Cancelar'}
              </button>
              {!isSupabaseConfigured && (
                <button className="px-7 py-2.5 bg-green-600 text-white text-xs font-bold rounded-xl hover:bg-green-500 transition-all shadow-lg shadow-green-600/20 cursor-pointer" onClick={() => setShowSupabaseModal(false)}>
                  Conectar e Sincronizar
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
