import { createRoot } from 'react-dom/client';
import '../styles/global.css';
import StatusApp from './StatusApp';

// 状态气泡窗口是透明的，卡片外围的留边必须透出网页，不能被首帧底色盖住
document.documentElement.style.background = 'transparent';
document.body.style.background = 'transparent';

createRoot(document.getElementById('app')!).render(<StatusApp />);
