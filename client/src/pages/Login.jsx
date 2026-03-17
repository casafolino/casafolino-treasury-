import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';

const Login = () => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError('');

    try {
      const res = await fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password })
      });
      
      const data = await res.json();
      
      if (res.ok && data.success) {
        login(data.token);
        navigate('/'); // redirect to dashboard
      } else {
        setError(data.error || 'Autenticazione fallita.');
      }
    } catch (err) {
      setError('Errore di connessione al server.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-beige flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <h1 className="font-serif text-4xl font-bold text-olive mb-2">CasaFolino</h1>
        <h2 className="text-xl text-charcoal/70 mb-8">Treasury Manager</h2>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-4 shadow sm:rounded-lg sm:px-10 border border-gray-100">
          <div className="flex justify-center mb-6">
            <div className="w-12 h-12 bg-olive/10 rounded-full flex items-center justify-center text-olive">
              <Lock className="w-6 h-6" />
            </div>
          </div>
          
          <form className="space-y-6" onSubmit={handleLogin}>
            <div>
              <label className="block text-sm font-medium text-charcoal">
                Password di Sicurezza
              </label>
              <div className="mt-1">
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="appearance-none block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm placeholder-gray-400 focus:outline-none focus:ring-olive focus:border-olive sm:text-sm text-charcoal"
                />
              </div>
            </div>

            {error && (
              <div className="text-sm text-red-600 bg-red-50 p-2 rounded border border-red-100">
                {error}
              </div>
            )}

            <div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-olive hover:bg-olive/90 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-olive disabled:opacity-50 transition-colors"
              >
                {isSubmitting ? 'Verifica...' : 'Accedi al Sistema'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;
