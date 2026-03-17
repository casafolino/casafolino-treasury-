import React from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import Scadenziario from './pages/Scadenziario';
import Forecast from './pages/Forecast';
import Categorie from './pages/Categorie';
import Scenari from './pages/Scenari';
import Impostazioni from './pages/Impostazioni';
import Pagamenti from './pages/Pagamenti';
import PosizioneCassa from './pages/PosizioneCassa';
import Partitario from './pages/Partitario';
import Report from './pages/Report';
import Login from './pages/Login';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';

const App = () => {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/*" element={
            <ProtectedRoute>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/cassa" element={<PosizioneCassa />} />
                <Route path="/forecast" element={<Forecast />} />
                <Route path="/scadenziario" element={<Scadenziario />} />
                <Route path="/partitario" element={<Partitario />} />
                <Route path="/pagamenti" element={<Pagamenti />} />
                <Route path="/categorie" element={<Categorie />} />
                <Route path="/scenari" element={<Scenari />} />
                <Route path="/report" element={<Report />} />
                <Route path="/settings" element={<Impostazioni />} />
              </Routes>
            </ProtectedRoute>
          } />
        </Routes>
      </Router>
    </AuthProvider>
  );
};

export default App;
