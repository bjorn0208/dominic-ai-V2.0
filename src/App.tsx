/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Loading from './pages/Loading';
import Workspace from './pages/Workspace';
import Gallery from './pages/Gallery';
import Planning from './pages/Planning';
import Templates from './pages/Templates';
import Organization from './pages/Organization';
import { AppProvider } from './context/AppContext';
import { AuthProvider } from './context/AuthContext';

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Frontend Error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0a0a14] flex items-center justify-center p-6 text-center">
          <div className="max-w-md w-full bg-[#11111e] border border-white/10 rounded-2xl p-8 shadow-2xl">
            <span translate="no" className="material-symbols-outlined notranslate text-5xl text-red-500 mb-4">error</span>
            <h1 className="text-2xl font-bold text-white mb-2">Ops! Algo deu errado.</h1>
            <p className="text-slate-400 mb-6">O aplicativo encontrou um erro inesperado. Tente recarregar a página.</p>
            <button 
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-blue-600 text-white font-bold hover:brightness-110 transition-all"
            >
              Recarregar Página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/planning" element={<Planning />} />
              <Route path="/loading" element={<Loading />} />
              <Route path="/workspace" element={<Workspace />} />
              <Route path="/gallery" element={<Gallery />} />
              <Route path="/templates" element={<Templates />} />
              <Route path="/organization" element={<Organization />} />
            </Routes>
          </BrowserRouter>
        </AppProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
