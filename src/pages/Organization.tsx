import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { useAuth } from '../context/AuthContext';

type Tab = 'members' | 'invites' | 'integrations';

export default function Organization() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<Tab>('members');

  const orgName = `Org de ${user?.displayName?.split(' ')[0] || 'Arthur'}`;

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
          Sair das Configurações
        </button>
      </header>

      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-12">
        <div className="flex items-center gap-4 mb-12">
          <div className="size-16 rounded-2xl bg-gradient-to-br from-[#4F46E5] to-[#9333EA] flex items-center justify-center text-white text-2xl font-bold">
            {orgName.charAt(7)}
          </div>
          <div>
            <h1 className="text-3xl font-bold">{orgName}</h1>
            <p className="text-slate-500">Configurações da Organização e Equipe</p>
          </div>
        </div>

        <div className="flex gap-8 border-b border-white/5 mb-8">
          {[
            { id: 'members', label: 'Membros', icon: 'group' },
            { id: 'invites', label: 'Convites', icon: 'mail' },
            { id: 'integrations', label: 'Integrações', icon: 'extension' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as Tab)}
              className={`flex items-center gap-2 pb-4 text-sm font-medium transition-all relative ${
                activeTab === tab.id ? 'text-white' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              <span translate="no" className="material-symbols-outlined notranslate text-lg">{tab.icon}</span>
              {tab.label}
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 w-full h-0.5 bg-primary rounded-full" />
              )}
            </button>
          ))}
        </div>

        <div className="bg-[#111114] border border-white/10 rounded-3xl p-8">
          {activeTab === 'members' && (
            <div className="space-y-6">
              <div className="flex justify-between items-center">
                <h2 className="text-xl font-bold">Membros da Equipe</h2>
                <button className="px-4 py-2 bg-primary rounded-xl text-sm font-bold hover:bg-primary/90 transition-all">
                  Convidar Membro
                </button>
              </div>
              <div className="divide-y divide-white/5">
                <div className="py-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={user?.photoURL || ''} className="size-10 rounded-full border border-white/10" alt="" />
                    <div>
                      <p className="font-medium">{user?.displayName}</p>
                      <p className="text-xs text-slate-500">{user?.email}</p>
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-bold uppercase tracking-wider">Dono</span>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'invites' && (
            <div className="text-center py-12">
              <div className="size-16 rounded-full bg-white/5 flex items-center justify-center mx-auto mb-4 text-slate-500">
                <span translate="no" className="material-symbols-outlined notranslate text-3xl">mail</span>
              </div>
              <h2 className="text-xl font-bold mb-2">Nenhum convite pendente</h2>
              <p className="text-slate-500 max-w-sm mx-auto">Convide novos membros para colaborar nos seus projetos da organização.</p>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { name: 'GitHub', desc: 'Sincronize seu código automaticamente.', icon: 'code', connected: true },
                { name: 'Slack', desc: 'Receba notificações de deploy.', icon: 'chat', connected: false },
                { name: 'Google Drive', desc: 'Exporte relatórios e dados.', icon: 'folder', connected: false },
                { name: 'Discord', desc: 'Alertas de erros em tempo real.', icon: 'notifications', connected: false },
              ].map((item) => (
                <div key={item.name} className="p-4 rounded-2xl border border-white/5 bg-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="size-10 rounded-xl bg-white/5 flex items-center justify-center text-slate-400">
                      <span translate="no" className="material-symbols-outlined notranslate">{item.icon}</span>
                    </div>
                    <div>
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.desc}</p>
                    </div>
                  </div>
                  <button className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-all ${
                    item.connected ? 'bg-green-500/10 text-green-500' : 'bg-white/10 text-white hover:bg-white/20'
                  }`}>
                    {item.connected ? 'Conectado' : 'Conectar'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
