import { createRoot } from 'react-dom/client';
import { Dashboard } from './dashboard';
import './styles.css';

const container = document.getElementById('root');
if (container) createRoot(container).render(<Dashboard />);
