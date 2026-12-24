import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import '@/icons';
import BookmarkApp from './BookmarkApp';

// 弹窗是透明背景的小窗，卡片外围留 8px 透出桌面
document.documentElement.style.background = 'transparent';
document.body.style.background = 'transparent';

createRoot(document.getElementById('app')!).render(<BookmarkApp />);
