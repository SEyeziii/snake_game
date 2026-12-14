import Phaser from 'phaser';

const TILE_SIZE = 16; 
const SNAKE_SPEED = 130; 

const GRID_COLS = 30;
const GRID_ROWS = 20;

type FoodType = 'regular' | 'golden' | 'powerup';

export class GameScene extends Phaser.Scene {
  private snake: { x: number, y: number }[] = [];
  private food!: { x: number, y: number, type: FoodType };
  private walls: { x: number, y: number }[] = []; 
  private direction: { x: number, y: number } = { x: 1, y: 0 };
  private nextDirection: { x: number, y: number } = { x: 1, y: 0 };
  
  private snakeGraphics!: Phaser.GameObjects.Graphics;
  private foodGraphics!: Phaser.GameObjects.Graphics;
  private wallsGraphics!: Phaser.GameObjects.Graphics;
  
  private scoreText!: Phaser.GameObjects.Text;
  private powerupText!: Phaser.GameObjects.Text;
  private score = 0;
  private isGameOver = false;
  private isPaused = false;
  private pauseText?: Phaser.GameObjects.Text;
  
  private moveTimer!: Phaser.Time.TimerEvent;

  private offsetX = 0;
  private offsetY = 0;

  // Переменные для усиления
  private isPowerupActive = false;
  private powerupTimer?: Phaser.Time.TimerEvent;
  private powerupTimeLeft = 0;

  constructor() {
    super('GameScene');
  }

  create(): void {
    this.isGameOver = false;
    this.isPaused = false;
    this.isPowerupActive = false;
    this.score = 0;
    this.snake = [{ x: 15, y: 10 }, { x: 14, y: 10 }, { x: 13, y: 10 }]; 
    this.walls = [];
    this.direction = { x: 1, y: 0 };
    this.nextDirection = { x: 1, y: 0 };

    this.offsetX = Math.max(0, (this.scale.width - GRID_COLS * TILE_SIZE) / 2);
    this.offsetY = Math.max(0, (this.scale.height - GRID_ROWS * TILE_SIZE) / 2);

    this.drawLightBackground();
    this.drawFieldBorder();

    this.snakeGraphics = this.add.graphics();
    this.foodGraphics = this.add.graphics();
    this.wallsGraphics = this.add.graphics();
    
    // Счёт слева сверху
    this.scoreText = this.add.text(16, 16, 'Счёт: 0', { 
      fontFamily: 'system-ui, sans-serif',
      fontSize: '20px', 
      color: '#3d405b',
      fontStyle: 'bold'
    });

    // Индикатор усиления под счётом
    this.powerupText = this.add.text(16, 44, '', { 
      fontFamily: 'system-ui, sans-serif',
      fontSize: '16px', 
      color: '#0284c7',
      fontStyle: 'bold'
    });
    
    // Подсказки сверху по центру
    this.add.text(this.scale.width / 2, 18, 'Стрелки / WASD — движение   •   P / Esc — пауза', { 
      fontFamily: 'system-ui, sans-serif',
      fontSize: '13px', 
      color: '#6b705c',
      fontStyle: 'bold'
    }).setOrigin(0.5, 0);

    this.pauseText = this.add.text(this.scale.width / 2, this.scale.height / 2, 'ПАУЗА', {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '48px',
      color: '#d97706',
      fontStyle: 'bold'
    }).setOrigin(0.5).setVisible(false);

    if (!this.input.keyboard) throw new Error('Keyboard unavailable');
    
    this.input.keyboard.on('keydown-UP', () => this.setDirection(0, -1));
    this.input.keyboard.on('keydown-W', () => this.setDirection(0, -1));
    this.input.keyboard.on('keydown-DOWN', () => this.setDirection(0, 1));
    this.input.keyboard.on('keydown-S', () => this.setDirection(0, 1));
    this.input.keyboard.on('keydown-LEFT', () => this.setDirection(-1, 0));
    this.input.keyboard.on('keydown-A', () => this.setDirection(-1, 0));
    this.input.keyboard.on('keydown-RIGHT', () => this.setDirection(1, 0));
    this.input.keyboard.on('keydown-D', () => this.setDirection(1, 0));

    this.input.keyboard.on('keydown-P', () => this.togglePause());
    this.input.keyboard.on('keydown-ESC', () => this.togglePause());

    this.input.keyboard.on('keydown-SPACE', () => {
      if (this.isGameOver) this.scene.restart();
    });

    this.moveTimer = this.time.addEvent({
      delay: SNAKE_SPEED,
      callback: this.moveSnake,
      callbackScope: this,
      loop: true
    });

    this.spawnFood();
    this.drawSnake();
    this.drawFood();
  }

  private drawLightBackground() {
    const bg = this.add.graphics();
    const steps = 40; 
    const heightPerStep = this.scale.height / steps;

    // Мягкий тёплый песочно-кремовый фон
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const r = Math.floor(236 + (226 - 236) * t);
      const g = Math.floor(230 + (218 - 230) * t);
      const b = Math.floor(218 + (203 - 218) * t);

      bg.fillStyle(Phaser.Display.Color.GetColor(r, g, b), 1);
      bg.fillRect(0, i * heightPerStep, this.scale.width, heightPerStep + 1);
    }
  }

  private drawFieldBorder() {
    const border = this.add.graphics();
    const fieldWidth = GRID_COLS * TILE_SIZE;
    const fieldHeight = GRID_ROWS * TILE_SIZE;

    // Деликатная мягкая тень под полем
    border.fillStyle(0xc9c1b1, 0.45);
    border.fillRoundedRect(this.offsetX + 3, this.offsetY + 3, fieldWidth, fieldHeight, 6);

    // Менее контрастный тёплый молочно-бежевый фон поля
    border.fillStyle(0xf4f0e6, 1); 
    border.fillRoundedRect(this.offsetX, this.offsetY, fieldWidth, fieldHeight, 6);

    // Очень мягкая сетка
    border.lineStyle(1, 0xe5dfd1, 0.8);
    for (let col = 1; col < GRID_COLS; col++) {
      const x = this.offsetX + col * TILE_SIZE;
      border.lineBetween(x, this.offsetY, x, this.offsetY + fieldHeight);
    }
    for (let row = 1; row < GRID_ROWS; row++) {
      const y = this.offsetY + row * TILE_SIZE;
      border.lineBetween(this.offsetX, y, this.offsetX + fieldWidth, y);
    }
    
    // Аккуратная рамка в тон палитры
    border.lineStyle(2, 0xb7b7a4, 1);
    border.strokeRoundedRect(this.offsetX, this.offsetY, fieldWidth, fieldHeight, 6);
  }

  private togglePause() {
    if (this.isGameOver) return;
    this.isPaused = !this.isPaused;
    this.pauseText?.setVisible(this.isPaused);
    
    this.moveTimer.paused = this.isPaused;
    if (this.powerupTimer) this.powerupTimer.paused = this.isPaused;
  }

  private setDirection(x: number, y: number) {
    if (this.direction.x === -x && this.direction.y === -y) return;
    if (this.isGameOver || this.isPaused) return;
    this.nextDirection = { x, y };
  }

  private activatePowerup() {
    this.isPowerupActive = true;
    this.powerupTimeLeft = 5;
    this.powerupText.setText(`⚡ УСИЛЕНИЕ: ${this.powerupTimeLeft}с`);

    if (this.powerupTimer) this.powerupTimer.destroy();

    this.powerupTimer = this.time.addEvent({
      delay: 1000,
      callback: () => {
        if (this.isPaused) return;
        this.powerupTimeLeft--;
        
        if (this.powerupTimeLeft > 0) {
          this.powerupText.setText(`⚡ УСИЛЕНИЕ: ${this.powerupTimeLeft}с`);
        } else {
          this.isPowerupActive = false;
          this.powerupText.setText('');
          this.powerupTimer?.destroy();
        }
        this.drawSnake();
        this.drawWalls();
      },
      loop: true
    });
  }

  private moveSnake() {
    if (this.isGameOver || this.isPaused) return;

    this.direction = { ...this.nextDirection };

    const head = this.snake[0];
    const newHead = {
      x: head.x + this.direction.x,
      y: head.y + this.direction.y
    };

    // Проверка выхода за границы
    if (newHead.x < 0 || newHead.x >= GRID_COLS || newHead.y < 0 || newHead.y >= GRID_ROWS) {
      this.gameOver();
      return;
    }

    // Проверка столкновения со стенами (с учетом усиления)
    const wallIndex = this.walls.findIndex(w => w.x === newHead.x && w.y === newHead.y);
    if (wallIndex !== -1) {
      if (this.isPowerupActive) {
        const blockStartX = newHead.x % 2 === 0 ? newHead.x : newHead.x - 1;
        const blockStartY = newHead.y % 2 === 0 ? newHead.y : newHead.y - 1;
        
        this.walls = this.walls.filter(w => 
          !(w.x >= blockStartX && w.x <= blockStartX + 1 && 
            w.y >= blockStartY && w.y <= blockStartY + 1)
        );
        this.drawWalls();
      } else {
        this.gameOver();
        return;
      }
    }

    // Проверка столкновения с собой
    for (let i = 0; i < this.snake.length - 1; i++) {
      if (this.snake[i].x === newHead.x && this.snake[i].y === newHead.y) {
        this.gameOver();
        return;
      }
    }
    
    this.snake.unshift(newHead);

    // Проверка поедания еды
    if (newHead.x === this.food.x && newHead.y === this.food.y) {
      if (this.food.type === 'golden') {
        this.score += 5;
        const tail = this.snake[this.snake.length - 1];
        for (let i = 0; i < 4; i++) {
          this.snake.push({ x: tail.x, y: tail.y });
        }
      } else if (this.food.type === 'powerup') {
        this.activatePowerup();
      } else {
        this.score += 1;
      }
      
      this.scoreText.setText(`Счёт: ${this.score}`);
      
      if (this.score % 5 === 0 && this.score > 0) {
        this.spawnWall();
      }

      this.spawnFood();
    } else {
      this.snake.pop(); 
    }

    this.drawSnake();
    this.drawFood();
  }

  private spawnWall() {
    let attempts = 0;
    while (attempts < 100) {
      const startX = Phaser.Math.Between(0, GRID_COLS - 2);
      const startY = Phaser.Math.Between(0, GRID_ROWS - 2);

      const blockCoords = [
        { x: startX, y: startY },
        { x: startX + 1, y: startY },
        { x: startX, y: startY + 1 },
        { x: startX + 1, y: startY + 1 }
      ];

      const isCollision = blockCoords.some(block => 
        this.snake.some(s => s.x === block.x && s.y === block.y) ||
        (this.food.x === block.x && this.food.y === block.y) ||
        this.walls.some(w => w.x === block.x && w.y === block.y)
      );

      let tooClose = false;
      for (let dx = -1; dx <= 2; dx++) {
        for (let dy = -1; dy <= 2; dy++) {
          if (this.walls.some(w => w.x === startX + dx && w.y === startY + dy)) {
            tooClose = true;
          }
        }
      }

      if (!isCollision && !tooClose) {
        this.walls.push(...blockCoords);
        this.drawWalls(); 
        return;
      }
      attempts++;
}
}
private gameOver() {
this.isGameOver = true;
this.moveTimer.destroy();
if (this.powerupTimer) this.powerupTimer.destroy();
const fieldCenterX = this.offsetX + (GRID_COLS * TILE_SIZE) / 2;
const fieldCenterY = this.offsetY + (GRID_ROWS * TILE_SIZE) / 2;
const overlay = this.add.graphics();
overlay.fillStyle(0xf4f0e6, 0.88);
overlay.fillRoundedRect(this.offsetX, this.offsetY, GRID_COLS * TILE_SIZE, GRID_ROWS * TILE_SIZE, 6);
this.add.text(fieldCenterX, fieldCenterY - 22, 'ИГРА ОКОНЧЕНА', {
fontFamily: 'system-ui, sans-serif',
fontSize: '36px',
fontStyle: 'bold',
color: '#e05a47',
align: 'center'
}).setOrigin(0.5);
this.add.text(fieldCenterX, fieldCenterY + 24, 'Нажми ПРОБЕЛ для перезапуска', {
fontFamily: 'system-ui, sans-serif',
fontSize: '16px',
color: '#3d405b',
fontStyle: 'bold',
align: 'center'
}).setOrigin(0.5);
}
private spawnFood() {
let validPos = false;
while (!validPos) {
const rand = Phaser.Math.Between(1, 100);
let type: FoodType = 'regular';
if (rand > 85 && rand <= 95) type = 'golden';
else if (rand > 95) type = 'powerup';
this.food = {
x: Phaser.Math.Between(0, GRID_COLS - 1),
y: Phaser.Math.Between(0, GRID_ROWS - 1),
type
};
validPos = !this.snake.some(s => s.x === this.food.x && s.y === this.food.y) &&
!this.walls.some(w => w.x === this.food.x && w.y === this.food.y);
}
}
private drawSnake() {
this.snakeGraphics.clear();
// Свежий травянисто-зелёный градиент или небесно-голубой при усилении
const headColor = this.isPowerupActive ? 0x38bdf8 : 0x52b788;
const tailColor = this.isPowerupActive ? 0x0284c7 : 0x2d6a4f;
for (let i = this.snake.length - 1; i >= 0; i--) {
const segment = this.snake[i];
const r = Phaser.Display.Color.Interpolate.ColorWithColor(
Phaser.Display.Color.ValueToColor(tailColor),
Phaser.Display.Color.ValueToColor(headColor),
this.snake.length - 1,
i
);
const color = Phaser.Display.Color.GetColor(r.r, r.g, r.b);
const padding = i === 0 ? 1 : 2;
// Мягкая тень
this.snakeGraphics.fillStyle(0x94a3b8, 0.25);
this.snakeGraphics.fillRoundedRect(
this.offsetX + segment.x * TILE_SIZE + padding + 1,
this.offsetY + segment.y * TILE_SIZE + padding + 1,
TILE_SIZE - padding * 2,
TILE_SIZE - padding * 2,
5
);
// Сегмент змейки
this.snakeGraphics.fillStyle(color, 1);
this.snakeGraphics.fillRoundedRect(
this.offsetX + segment.x * TILE_SIZE + padding,
this.offsetY + segment.y * TILE_SIZE + padding,
TILE_SIZE - padding * 2,
TILE_SIZE - padding * 2,
5
);
}
const head = this.snake[0];
const headX = this.offsetX + head.x * TILE_SIZE;
const headY = this.offsetY + head.y * TILE_SIZE;
let eye1X = 4, eye1Y = 4, eye2X = 8, eye2Y = 4;
if (this.direction.x === -1) {
eye1X = 4; eye1Y = 4; eye2X = 4; eye2Y = 8;
} else if (this.direction.x === 1) {
eye1X = 8; eye1Y = 4; eye2X = 8; eye2Y = 8;
} else if (this.direction.y === -1) {
eye1X = 4; eye1Y = 4; eye2X = 8; eye2Y = 4;
} else if (this.direction.y === 1) {
eye1X = 4; eye1Y = 8; eye2X = 8; eye2Y = 8;
}
this.snakeGraphics.fillStyle(0xffffff, 1);
this.snakeGraphics.fillCircle(headX + eye1X, headY + eye1Y, 1.5);
this.snakeGraphics.fillCircle(headX + eye2X, headY + eye2Y, 1.5);
}
private drawFood() {
this.foodGraphics.clear();
const foodX = this.offsetX + this.food.x * TILE_SIZE + TILE_SIZE / 2;
const foodY = this.offsetY + this.food.y * TILE_SIZE + TILE_SIZE / 2;
let baseColor = 0xef476f; // Обычное (сочный ягодно-коралловый)
if (this.food.type === 'golden') baseColor = 0xf59e0b; // Золотое (тёплый медовый)
if (this.food.type === 'powerup') baseColor = 0x38bdf8; // Усиление (яркий голубой)
// Лёгкий пастельный ореол
this.foodGraphics.fillStyle(baseColor, 0.2);
this.foodGraphics.fillCircle(foodX, foodY, (TILE_SIZE / 2) + 2.5);
// Основной кружок
this.foodGraphics.fillStyle(baseColor, 1);
this.foodGraphics.fillCircle(foodX, foodY, TILE_SIZE / 2.5);
// Белый блик
this.foodGraphics.fillStyle(0xffffff, 0.85);
this.foodGraphics.fillCircle(foodX - 2, foodY - 2, TILE_SIZE / 8);
}
private drawWalls() {
this.wallsGraphics.clear();
this.walls.forEach(w => {
const x = this.offsetX + w.x * TILE_SIZE;
const y = this.offsetY + w.y * TILE_SIZE;
const isFlashing = this.isPowerupActive && (this.powerupTimeLeft % 2 === 0);
const mainColor = isFlashing ? 0x38bdf8 : 0x8d9982;
const topHighlight = isFlashing ? 0x7dd3fc : 0xa5b199;
// Мягкая тень под плиткой
this.wallsGraphics.fillStyle(0xb7b7a4, 0.45);
this.wallsGraphics.fillRoundedRect(x + 1.5, y + 1.5, TILE_SIZE - 1, TILE_SIZE - 1, 4);
// Основной скруглённый блок
this.wallsGraphics.fillStyle(mainColor, 1);
this.wallsGraphics.fillRoundedRect(x + 0.5, y + 0.5, TILE_SIZE - 1, TILE_SIZE - 1, 4);
// Внутренняя светлая фаска для объёма
this.wallsGraphics.fillStyle(topHighlight, 0.85);
this.wallsGraphics.fillRoundedRect(x + 2.5, y + 2.5, TILE_SIZE - 5, TILE_SIZE - 5, 2.5);
});
}
}