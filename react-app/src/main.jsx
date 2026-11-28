import React from 'react';
import { createRoot } from 'react-dom/client';
import HeritageApp from './HeritageApp.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<React.StrictMode><HeritageApp /></React.StrictMode>);
