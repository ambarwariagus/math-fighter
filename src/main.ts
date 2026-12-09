import './styles/main.css';
import { MathFighterApp } from './ui/appController';

const root = document.getElementById('app');
if (root) {
  new MathFighterApp(root);
}
