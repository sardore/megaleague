import './weller-probe.js';
import * as pay from '../../src/ui/payment.js';
import * as choice from '../../src/ui/action-choices.js';
import * as elix from '../../src/features/elixian.js';
import * as act from '../../src/engine/actions.js';
Object.assign(window.probe, { pay, choice, elix, act });
