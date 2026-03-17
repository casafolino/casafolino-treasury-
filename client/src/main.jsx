import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

// Global Fetch Interceptor per JWT
const originalFetch = window.fetch;
window.fetch = async (...args) => {
  let [resource, config] = args;
  
  if (typeof resource === 'string' && resource.startsWith('http://localhost:3001/api/')) {
    const token = localStorage.getItem('treasury_token');
    
    if (token && !resource.includes('/api/auth/login')) {
      config = config || {};
      config.headers = {
        ...config.headers,
        Authorization: `Bearer ${token}`
      };
    }
  }
  
  const response = await originalFetch(resource, config);
  
  if (response.status === 401 && !resource.includes('/api/auth/login')) {
     localStorage.removeItem('treasury_token');
     window.location.href = '/login';
  }
  
  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
