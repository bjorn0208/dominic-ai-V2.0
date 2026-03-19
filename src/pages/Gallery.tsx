import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { useAppContext } from '../context/AppContext';
import Logo from '../components/Logo';

interface Project {
  id: string;
  name: string;
  prompt: string;
  code: string;
  createdAt: any;
  updatedAt: any;
}

export default function Gallery() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const { setGeneratedCode, setPrompt, setChatHistory, setCurrentProjectId } = useAppContext();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      navigate('/');
      return;
    }

    const fetchProjects = async () => {
      try {
        const q = query(
          collection(db, 'projects'),
          where('userId', '==', user.uid),
          orderBy('updatedAt', 'desc')
        );
        const querySnapshot = await getDocs(q);
        const fetchedProjects: Project[] = [];
        querySnapshot.forEach((doc) => {
          fetchedProjects.push({ id: doc.id, ...doc.data() } as Project);
        });
        setProjects(fetchedProjects);
      } catch (error) {
        console.error('Error fetching projects:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchProjects();
  }, [user, authLoading, navigate]);

  const handleOpenProject = (project: Project) => {
    setGeneratedCode(project.code);
    setPrompt(project.prompt);
    setCurrentProjectId(project.id);
    setChatHistory([
      { role: 'ai', content: 'Projeto carregado com sucesso! O que você gostaria de alterar agora?' }
    ]);
    navigate('/workspace');
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background-dark flex items-center justify-center">
        <div className="text-primary text-xl font-bold animate-pulse">Carregando projetos...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background-dark flex flex-col">
      <header className="flex items-center justify-between border-b border-white/10 px-6 py-4 md:px-20 lg:px-40">
        <div 
          className="flex items-center gap-3 cursor-pointer hover:opacity-80 transition-opacity"
          onClick={() => navigate('/')}
        >
          <Logo className="size-8" />
          <h2 className="text-white text-xl font-bold tracking-tight font-display italic">Dominic IA</h2>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            {user?.photoURL && (
              <img src={user.photoURL} alt="Profile" className="w-8 h-8 rounded-full border border-white/20" referrerPolicy="no-referrer" />
            )}
            <span className="text-white text-sm font-medium hidden sm:block">{user?.displayName}</span>
          </div>
        </div>
      </header>
      
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-12">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-white tracking-tight">Meus Projetos</h1>
          <button 
            onClick={() => navigate('/')}
            className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg text-sm font-semibold transition-colors flex items-center gap-2"
          >
            <span translate="no" className="material-symbols-outlined notranslate text-sm">add</span>
            Novo Projeto
          </button>
        </div>

        {projects.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-12 text-center flex flex-col items-center justify-center">
            <span translate="no" className="material-symbols-outlined notranslate text-6xl text-slate-600 mb-4">folder_open</span>
            <h3 className="text-xl font-bold text-white mb-2">Nenhum projeto encontrado</h3>
            <p className="text-slate-400 max-w-md mb-6">Você ainda não gerou nenhum aplicativo. Volte para a página inicial e digite um prompt para começar.</p>
            <button 
              onClick={() => navigate('/')}
              className="bg-white/10 hover:bg-white/20 text-white px-6 py-3 rounded-xl font-medium transition-colors"
            >
              Criar meu primeiro app
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <div 
                key={project.id} 
                onClick={() => handleOpenProject(project)}
                className="bg-white/5 border border-white/10 hover:border-primary/50 rounded-2xl p-6 cursor-pointer transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10 group flex flex-col h-full"
              >
                <div className="flex items-start justify-between mb-4">
                  <div className="bg-primary/20 text-primary p-3 rounded-xl">
                    <span translate="no" className="material-symbols-outlined notranslate">code_blocks</span>
                  </div>
                  <span className="text-xs text-slate-500 font-medium">
                    {project.updatedAt?.toDate ? project.updatedAt.toDate().toLocaleDateString('pt-BR') : 'Recente'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mb-2 line-clamp-1 group-hover:text-primary transition-colors">
                  {project.name || 'Projeto sem nome'}
                </h3>
                <p className="text-sm text-slate-400 line-clamp-3 mb-6 flex-1">
                  {project.prompt}
                </p>
                <div className="flex items-center text-primary text-sm font-semibold mt-auto">
                  Abrir no Workspace
                  <span translate="no" className="material-symbols-outlined notranslate text-sm ml-1 group-hover:translate-x-1 transition-transform">arrow_forward</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
