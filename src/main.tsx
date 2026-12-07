import {AppTooltip} from './Tooltip';
import './tooltip.css';
import '@fontsource-variable/manrope';
import React from 'react';
import ReactDOM from 'react-dom/client';
import '@fontsource-variable/space-grotesk/wght.css';
import '@fontsource-variable/jetbrains-mono/wght.css';
import App from './App';
import WidgetApp from './WidgetApp';
import './styles.css';
import './refresh.css';
import './modern.css';
import './refined.css';
import './scrollbars.css';
import './v33.css';
import './v34-folders.css';
import './v35-folders.css';
import './v36-sidebar.css';
import './v37-dashboard.css';
import './v38-typography.css';
import './auth.css';
import './dashboard-fit.css';
import './accent.css';
import './task-readability.css';
import './workspace-polish.css';
import './widget.css';
import './dashboard-player.css';
import './credential-card.css';

ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><AppTooltip/>{new URLSearchParams(window.location.search).has('widget')?<WidgetApp/>:<App/>}</React.StrictMode>);

import './modal-polish.css';

import './world-clocks.css';

import './folder-entry-cards.css';

import './dashboard-adaptive.css';
