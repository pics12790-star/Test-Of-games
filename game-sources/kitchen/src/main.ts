import './styles.css';
import './service-ui.css';
import { Game } from './game/Game';

const canvas = document.querySelector<HTMLCanvasElement>('#game-canvas');

if (!canvas) {
  throw new Error('Missing #game-canvas element.');
}

const game = new Game(canvas);
if(new URLSearchParams(location.search).get('qa')==='1')(window as unknown as {__collectionKitchen:Game}).__collectionKitchen=game;
game.start();

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    game.dispose();
  });
}
