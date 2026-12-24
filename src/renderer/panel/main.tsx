import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import '@/icons';
import PanelApp from './PanelApp';

// 面板窗口是透明的，卡片外围的 8px 留边必须透出桌面，不能被首帧底色盖住
document.documentElement.style.background = 'transparent';
document.body.style.background = 'transparent';

createRoot(document.getElementById('app')!).render(<PanelApp />);
