import './styles/game.css';
import './styles/weller.css';
import './styles/intro.css';
import './styles/zombie-scenes.css';
import './styles/zombie-cave.css';
import './styles/skill-fx.css';
import './styles/battle.css';
import './styles/arena.css';
import { initializeApplication } from './bootstrap.js';
import { installDiagnostics } from './runtime/diagnostics.js';
initializeApplication();
installDiagnostics();
import './styles/impact.css';
import './styles/battle-skin.css';
import './styles/card-page.css';
import './styles/results.css';
import { loadSkillSprite } from './presentation/skill-sprite.js';

loadSkillSprite();
