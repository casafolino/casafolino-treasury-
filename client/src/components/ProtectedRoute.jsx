import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Menu } from 'lucide-react';
import Sidebar from './Sidebar';

const ProtectedRoute = ({ children }) => {
  const { token, loading } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) {
    return <div className="h-screen w-full flex items-center justify-center text-charcoal/50">Verifica Credenziali...</div>;
  }

  if (!token) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return (
    <div className="flex flex-col lg:flex-row bg-beige min-h-screen font-sans">
      
      {/* Mobile Topbar */}
      <div className="lg:hidden bg-white border-b border-gray-200 p-4 flex justify-between items-center sticky top-0 z-30">
        <h1 className="font-serif text-xl font-bold text-olive">CasaFolino <span className="text-base font-sans font-normal text-charcoal/70">Treasury</span></h1>
        <button onClick={() => setSidebarOpen(true)} className="p-2 -mr-2 text-charcoal hover:bg-gray-50 rounded">
          <Menu size={24} />
        </button>
      </div>

      <Sidebar isOpen={sidebarOpen} setIsOpen={setSidebarOpen} />
      
      {/* Overlay mobile */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/20 z-40 lg:hidden backdrop-blur-sm transition-opacity" onClick={() => setSidebarOpen(false)}></div>
      )}

      <main className="flex-1 w-full lg:ml-64 overflow-y-auto overflow-x-hidden">
        {children}
      </main>
    </div>
  );
};

export default ProtectedRoute;
