import React from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAppContext } from '../context/AppContext';

const TEMPLATES = [
  {
    id: 'crm',
    title: 'CRM de Vendas',
    description: 'Gerencie leads, funil de vendas e contatos em um só lugar.',
    icon: 'payments',
    prompt: 'Crie um CRM de vendas completo com dashboard de metas, lista de leads, funil de vendas (kanban) e histórico de interações com clientes.'
  },
  {
    id: 'inventory',
    title: 'Gestão de Estoque',
    description: 'Controle de entradas, saídas e alertas de estoque baixo.',
    icon: 'inventory_2',
    prompt: 'Crie um sistema de gestão de estoque com controle de produtos, categorias, fornecedores, movimentações de entrada/saída e alertas de estoque mínimo.'
  },
  {
    id: 'finance',
    title: 'Dashboard Financeiro',
    description: 'Fluxo de caixa, DRE e gráficos de desempenho.',
    icon: 'query_stats',
    prompt: 'Crie um dashboard financeiro empresarial com controle de contas a pagar/receber, fluxo de caixa mensal, gráficos de receitas vs despesas e relatórios de lucratividade.'
  },
  {
    id: 'hr',
    title: 'Portal do RH',
    description: 'Gestão de funcionários, férias e documentos.',
    icon: 'badge',
    prompt: 'Crie um portal de RH para gestão de colaboradores, incluindo cadastro de funcionários, controle de férias, mural de avisos e repositório de documentos internos.'
  },
  {
    id: 'support',
    title: 'Suporte ao Cliente',
    description: 'Sistema de tickets e base de conhecimento.',
    icon: 'support_agent',
    prompt: 'Crie um sistema de suporte ao cliente com abertura de tickets, níveis de prioridade, atribuição de agentes, chat interno e uma base de conhecimento para FAQs.'
  }
];

export default function Templates() {
  const navigate = useNavigate();
  const { setPrompt } = useAppContext();

  const handleRemix = (prompt: string) => {
    setPrompt(prompt);
    navigate('/planning');
  };

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white flex flex-col">
      <header className="flex items-center justify-between px-6 py-4 lg:px-12 border-b border-white/5">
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
        <button 
          onClick={() => navigate('/')}
          className="text-sm font-medium text-slate-400 hover:text-white transition-colors"
        >
          Voltar
        </button>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-12">
        <div className="mb-12">
          <h1 className="text-4xl font-bold mb-4">Templates de Sistemas</h1>
          <p className="text-slate-400 text-lg">Escolha um modelo base para começar seu projeto e personalize como quiser.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {TEMPLATES.map((template) => (
            <div 
              key={template.id}
              className="bg-[#111114] border border-white/10 rounded-3xl p-6 hover:border-primary/50 transition-all group flex flex-col"
            >
              <div className="size-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary mb-6 group-hover:scale-110 transition-transform">
                <span translate="no" className="material-symbols-outlined notranslate text-2xl">{template.icon}</span>
              </div>
              <h3 className="text-xl font-bold mb-2">{template.title}</h3>
              <p className="text-slate-400 text-sm mb-8 flex-1">{template.description}</p>
              <button 
                onClick={() => handleRemix(template.prompt)}
                className="w-full py-3 rounded-xl bg-white/5 hover:bg-primary text-white font-bold text-sm transition-all border border-white/10 hover:border-primary"
              >
                Fazer Remix
              </button>
            </div>
          ))}
        </div>
      </main>
    </div>
  );
}
