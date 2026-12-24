import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import '@/icons';
import { ShellApp } from './ShellApp';

createRoot(document.getElementById('app')!).render(<ShellApp />);
